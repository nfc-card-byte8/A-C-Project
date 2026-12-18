import "server-only";
import { and, count, desc, eq, gte, ilike, lte, or, sql, type SQL } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/client";
import { orders, payments, refunds } from "@/db/schema";
import { nextStatuses, ORDER_STATUS_LABEL, ORDER_STATUSES, type OrderStatus } from "@/domain/order-status";
import { PAYMENT_METHOD_LABEL } from "@/domain/payment";
import { can, requirePermission } from "@/server/auth";
import { audit } from "@/server/audit";
import { changeOrderStatus, OrderError } from "@/server/order-workflow";
import { recordManualPayment } from "@/server/payments/service";
import { after } from "next/server";
import type { AdminResult } from "./products";

const PAGE_SIZE = 25;

export async function listOrders(input: { status?: OrderStatus; q?: string; from?: Date; to?: Date; page?: number } = {}) {
  await requirePermission("order:read");
  // Al abrir el listado también se cancelan los impagos caducados (ver expireUnpaidOrders).
  after(async () => {
    const { expireUnpaidOrders } = await import("@/server/orders");
    await expireUnpaidOrders().catch((error) => console.error("[admin] expireUnpaidOrders:", error));
  });
  const page = Math.max(1, input.page ?? 1);
  const q = input.q?.trim().replace(/^#/, "");
  const conditions: (SQL | undefined)[] = [
    input.status ? eq(orders.status, input.status) : undefined,
    input.from ? gte(orders.placedAt, input.from) : undefined,
    input.to ? lte(orders.placedAt, input.to) : undefined,
  ];
  if (q) {
    conditions.push(
      /^\d+$/.test(q)
        ? or(eq(orders.number, Number(q)), ilike(orders.phone, `%${q}%`), sql`${orders.billing}->>'documentNumber' = ${q}`)
        : or(ilike(orders.email, `%${q}%`), sql`${orders.shippingAddress}->>'recipientName' ilike ${`%${q}%`}`, sql`${orders.billing}->>'name' ilike ${`%${q}%`}`),
    );
  }
  const where = and(...conditions);

  const [rows, [{ total }], byStatus] = await Promise.all([
    db.query.orders.findMany({
      where,
      orderBy: [desc(orders.placedAt)],
      limit: PAGE_SIZE,
      offset: (page - 1) * PAGE_SIZE,
      columns: { id: true, number: true, status: true, paymentStatus: true, email: true, totalCents: true, placedAt: true, shippingMethodName: true, shippingAddress: true },
      with: {
        user: { columns: { name: true } },
        items: { columns: { quantity: true } },
        payments: { orderBy: (p, { desc }) => [desc(p.createdAt)], limit: 1, columns: { provider: true, status: true } },
      },
    }),
    db.select({ total: count() }).from(orders).where(where),
    db.select({ status: orders.status, n: count() }).from(orders).groupBy(orders.status),
  ]);

  return {
    page,
    pageSize: PAGE_SIZE,
    total,
    countsByStatus: Object.fromEntries(ORDER_STATUSES.map((s) => [s, byStatus.find((b) => b.status === s)?.n ?? 0])) as Record<OrderStatus, number>,
    items: rows.map((o) => ({
      id: o.id,
      number: o.number,
      status: o.status,
      statusLabel: ORDER_STATUS_LABEL[o.status],
      paymentStatus: o.paymentStatus,
      paymentMethod: o.payments[0]?.provider ?? null,
      paymentMethodLabel: o.payments[0] ? PAYMENT_METHOD_LABEL[o.payments[0].provider] : null,
      customerName: o.user?.name ?? o.shippingAddress?.recipientName ?? "",
      email: o.email,
      city: o.shippingAddress ? `${o.shippingAddress.city}, ${o.shippingAddress.province}` : "Retiro en tienda",
      shippingMethodName: o.shippingMethodName,
      itemCount: o.items.reduce((n, i) => n + i.quantity, 0),
      totalCents: o.totalCents,
      placedAt: o.placedAt,
    })),
  };
}

export async function getOrder(id: string) {
  const user = await requirePermission("order:read");
  const order = await db.query.orders.findFirst({
    where: eq(orders.id, id),
    with: {
      user: { columns: { id: true, name: true, email: true, phone: true, createdAt: true } },
      items: true,
      statusHistory: { orderBy: (h, { asc }) => [asc(h.createdAt)], with: { actor: { columns: { name: true, role: true } } } },
      payments: { orderBy: (p, { desc }) => [desc(p.createdAt)], columns: { rawResponse: false } },
      refunds: { orderBy: (r, { desc }) => [desc(r.createdAt)] },
      tickets: { columns: { id: true, number: true, subject: true, status: true } },
    },
  });
  if (!order) return null;
  return {
    ...order,
    statusLabel: ORDER_STATUS_LABEL[order.status],
    nextStatuses: nextStatuses(order.status).map((s) => ({ status: s, label: ORDER_STATUS_LABEL[s] })),
    canRefund: can(user, "order:refund"),
    refundedCents: order.refunds.filter((r) => r.status !== "failed").reduce((s, r) => s + r.amountCents, 0),
  };
}

export const updateOrderStatusSchema = z.object({
  status: z.enum(ORDER_STATUSES),
  note: z.string().trim().max(500).optional(),
  carrier: z.string().trim().max(80).optional(),
  trackingNumber: z.string().trim().max(80).optional(),
  notifyCustomer: z.boolean().optional(),
});

/** Cambia el estado desde el panel (admin o soporte). Valida la transición y avisa al cliente. */
export async function updateOrderStatus(id: string, input: z.input<typeof updateOrderStatusSchema>): Promise<AdminResult> {
  const user = await requirePermission("order:update_status");
  const parsed = updateOrderStatusSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const d = parsed.data;
  if (d.status === "refunded") return { ok: false, error: "Para reembolsar usa «Registrar reembolso»." };
  try {
    await changeOrderStatus(id, d.status, {
      actor: { id: user.id, role: user.role },
      note: d.note,
      carrier: d.carrier,
      trackingNumber: d.trackingNumber,
      notify: d.notifyCustomer,
    });
    return { ok: true, data: undefined };
  } catch (error) {
    if (error instanceof OrderError) return { ok: false, error: error.message };
    throw error;
  }
}

/** Confirma a mano un pago por transferencia o el cobro de un contra entrega. */
export async function confirmManualPayment(id: string, reference?: string): Promise<AdminResult> {
  const user = await requirePermission("order:update_status");
  try {
    await recordManualPayment(id, { actor: { id: user.id, role: user.role }, reference: reference?.trim() || undefined });
    return { ok: true, data: undefined };
  } catch (error) {
    if (error instanceof OrderError) return { ok: false, error: error.message };
    throw error;
  }
}

export async function setInternalNote(id: string, note: string): Promise<AdminResult> {
  const user = await requirePermission("order:read");
  await db.update(orders).set({ internalNote: note.trim().slice(0, 2000) || null }).where(eq(orders.id, id));
  await audit({ actor: { id: user.id, role: user.role }, action: "order.internal_note", entityType: "order", entityId: id, after: { note } });
  return { ok: true, data: undefined };
}

export const refundSchema = z.object({
  amountCents: z.number().int().positive("El importe debe ser mayor que 0."),
  reason: z.string().trim().min(3, "Indica el motivo.").max(500),
  /** Devolver las unidades al inventario (si el producto volvió en buen estado). */
  restock: z.boolean().default(false),
});

/**
 * Registra un reembolso. Payphone no tiene API pública de reembolso para el botón de pagos: el
 * reverso se hace desde el panel de Payphone (o por transferencia) y aquí queda constancia.
 * Si se reembolsa todo, el pedido pasa a "Reembolsado".
 */
export async function registerRefund(id: string, input: z.input<typeof refundSchema>): Promise<AdminResult> {
  const user = await requirePermission("order:refund");
  const parsed = refundSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const d = parsed.data;

  const order = await db.query.orders.findFirst({ where: eq(orders.id, id), with: { refunds: true, items: true } });
  if (!order) return { ok: false, error: "No encontramos ese pedido." };
  const paid = await db.query.payments.findFirst({ where: and(eq(payments.orderId, id), eq(payments.status, "approved")), orderBy: [desc(payments.createdAt)] });
  if (!paid) return { ok: false, error: "Este pedido no tiene ningún pago aprobado que reembolsar." };
  const already = order.refunds.filter((r) => r.status !== "failed").reduce((s, r) => s + r.amountCents, 0);
  if (already + d.amountCents > paid.amountCents) return { ok: false, error: "El reembolso supera lo cobrado." };

  const full = already + d.amountCents === paid.amountCents;
  await db.transaction(async (tx) => {
    await tx.insert(refunds).values({ paymentId: paid.id, orderId: id, amountCents: d.amountCents, reason: d.reason, status: "completed", createdBy: user.id });
    await tx.update(orders).set({ paymentStatus: full ? "refunded" : "partially_refunded" }).where(eq(orders.id, id));
    if (full) await tx.update(payments).set({ status: "refunded" }).where(eq(payments.id, paid.id));
    await audit({ actor: { id: user.id, role: user.role }, action: "order.refund", entityType: "order", entityId: id, after: d }, tx);
  });

  if (full && order.status !== "refunded" && order.status !== "cancelled") {
    await changeOrderStatus(id, "refunded", { actor: { id: user.id, role: user.role }, note: d.reason });
  }
  if (d.restock) {
    const { adjustStock } = await import("./products");
    for (const item of order.items) {
      if (item.variantId) await adjustStock({ variantId: item.variantId, delta: item.quantity, reason: "return", note: `Devolución pedido #${order.number}` });
    }
  }
  return { ok: true, data: undefined };
}

/** Pedidos de un cliente (para su ficha en el panel). */
export async function listOrdersByCustomer(userId: string) {
  await requirePermission("order:read");
  return db.query.orders.findMany({
    where: eq(orders.userId, userId),
    orderBy: [desc(orders.placedAt)],
    columns: { id: true, number: true, status: true, paymentStatus: true, totalCents: true, placedAt: true },
  });
}

