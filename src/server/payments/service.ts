import "server-only";
import { randomUUID } from "node:crypto";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { orders, payments } from "@/db/schema";
import type { Role } from "@/domain/permissions";
import { splitTax } from "@/domain/pricing";
import { appUrl, env } from "@/lib/env";
import { audit } from "@/server/audit";
import { changeOrderStatus, OrderError } from "@/server/order-workflow";
import { createPayphone, makeClientTransactionId, toPayphonePhone } from "./payphone";

const payphone = env.PAYPHONE_TOKEN ? createPayphone({ token: env.PAYPHONE_TOKEN, storeId: env.PAYPHONE_STORE_ID }) : null;
export const payphoneEnabled = payphone !== null;

/**
 * Prepara un cobro en Payphone para un pedido pendiente y devuelve la URL del formulario de pago.
 * Cada intento tiene su propio clientTransactionId y su fila en payments.
 */
export async function startPayphonePayment(input: { orderId: string; email: string; phone?: string | null; documentId?: string | null }): Promise<string> {
  if (!payphone) throw new Error("Payphone no está configurado (falta PAYPHONE_TOKEN).");
  const order = await db.query.orders.findFirst({ where: eq(orders.id, input.orderId) });
  if (!order || order.status !== "pending_payment") throw new OrderError("not_found", "El pedido no tiene un pago pendiente.");

  const clientTransactionId = makeClientTransactionId(order.number, randomUUID().replaceAll("-", "").slice(0, 12));
  const { baseCents, taxCents } = splitTax(order.totalCents, order.taxRateBps);

  // Cancela intentos anteriores sin terminar y abre uno nuevo.
  await db.transaction(async (tx) => {
    await tx.update(payments).set({ status: "cancelled" }).where(and(eq(payments.orderId, order.id), eq(payments.status, "pending")));
    await tx.insert(payments).values({ orderId: order.id, provider: "payphone", status: "pending", amountCents: order.totalCents, clientTransactionId });
  });

  const prepared = await payphone.prepare({
    clientTransactionId,
    amountWithTaxCents: baseCents,
    taxCents,
    reference: `Pedido ${order.number} - A/C Project`,
    responseUrl: `${appUrl}/api/pagos/payphone/retorno`,
    cancellationUrl: `${appUrl}/cuenta/pedidos/${order.number}?pago=cancelado`,
    email: input.email,
    phoneNumber: toPayphonePhone(input.phone),
    documentId: input.documentId ?? undefined,
  });
  return prepared.payWithCard;
}

export type PayphoneReturnResult =
  | { status: "approved"; orderNumber: number }
  | { status: "rejected"; orderNumber: number; message?: string }
  | { status: "unknown" };

/**
 * Procesa el regreso del cliente desde Payphone. Confirma la transacción (Payphone la revierte si no se
 * confirma en 5 minutos), comprueba que el importe coincide y marca el pedido como pagado.
 * Idempotente: si ya se procesó, devuelve el resultado guardado.
 */
export async function handlePayphoneReturn(id: number, clientTransactionId: string): Promise<PayphoneReturnResult> {
  if (!payphone || !Number.isInteger(id) || id <= 0 || !clientTransactionId) return { status: "unknown" };

  const payment = await db.query.payments.findFirst({
    where: and(eq(payments.clientTransactionId, clientTransactionId), eq(payments.provider, "payphone")),
    with: { order: { columns: { id: true, number: true } } },
  });
  if (!payment) return { status: "unknown" };
  const orderNumber = payment.order.number;
  if (payment.status === "approved") return { status: "approved", orderNumber };
  if (payment.status === "rejected") return { status: "rejected", orderNumber };

  const result = await payphone.confirm(id, clientTransactionId);
  const amountMatches = result.amountCents === payment.amountCents;
  const approved = result.approved && amountMatches && result.clientTransactionId === clientTransactionId;

  await db
    .update(payments)
    .set({
      status: approved ? "approved" : "rejected",
      providerTransactionId: String(result.transactionId),
      authorizationCode: result.authorizationCode ?? null,
      cardBrand: result.cardBrand ?? null,
      cardLast4: result.lastDigits?.slice(-4) ?? null,
      rawResponse: result.raw,
      approvedAt: approved ? new Date() : null,
      errorMessage: approved ? null : amountMatches ? (result.message ?? result.transactionStatus) : "El importe cobrado no coincide con el pedido",
    })
    .where(eq(payments.id, payment.id));

  if (result.approved && !approved) {
    console.error(`[payphone] cobro aprobado pero no válido en pedido ${orderNumber}: cobrado ${result.amountCents}, esperado ${payment.amountCents}. Revisar y reembolsar.`);
  }
  if (!approved) return { status: "rejected", orderNumber, message: result.message };

  try {
    await changeOrderStatus(payment.order.id, "paid", { actor: null, note: `Pago con tarjeta aprobado (autorización ${result.authorizationCode ?? "-"})` });
  } catch (error) {
    // Pago aprobado sobre un pedido ya cancelado (p. ej. caducó): queda registrado para reembolsar desde el panel.
    if (error instanceof OrderError) console.error(`[payphone] pago aprobado en pedido ${orderNumber} no pagable:`, error.message);
    else throw error;
  }
  const { sendOrderConfirmation } = await import("@/server/orders");
  await sendOrderConfirmation(payment.order.id);
  return { status: "approved", orderNumber };
}

/** Pago manual (transferencia o contra entrega) confirmado por el equipo desde el panel. */
export async function recordManualPayment(orderId: string, input: { actor: { id: string; role: Role }; reference?: string }): Promise<void> {
  const order = await db.query.orders.findFirst({ where: eq(orders.id, orderId), columns: { id: true, number: true, status: true, totalCents: true } });
  if (!order) throw new OrderError("not_found", "No encontramos ese pedido.");
  const payment = await db.query.payments.findFirst({ where: eq(payments.orderId, orderId), orderBy: [desc(payments.createdAt)] });
  if (payment && payment.status === "pending") {
    await db
      .update(payments)
      .set({ status: "approved", approvedAt: new Date(), rawResponse: { manual: true, reference: input.reference ?? null, confirmedBy: input.actor.id } })
      .where(eq(payments.id, payment.id));
  }
  await audit({ actor: input.actor, action: "payment.manual_confirm", entityType: "order", entityId: orderId, after: { reference: input.reference, amountCents: order.totalCents } });

  if (order.status === "pending_payment") {
    await changeOrderStatus(orderId, "paid", { actor: input.actor, note: input.reference ? `Pago recibido (ref. ${input.reference})` : "Pago recibido" });
  } else {
    // Contra entrega: el pedido ya estaba en preparación/enviado; solo se marca como cobrado.
    await db.update(orders).set({ paymentStatus: "paid", paidAt: new Date() }).where(eq(orders.id, orderId));
  }
}
