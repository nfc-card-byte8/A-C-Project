import "server-only";
import { randomUUID } from "node:crypto";
import { and, asc, count, desc, eq, gte, inArray, lt, sql } from "drizzle-orm";
import { after } from "next/server";
import { z } from "zod";
import { db } from "@/db/client";
import { CONSUMIDOR_FINAL_ID, ECUADOR_PROVINCES } from "@/db/ecuador";
import {
  addresses,
  type BillingSnapshot,
  cartItems,
  carts,
  couponRedemptions,
  coupons,
  inventoryMovements,
  orderItems,
  orders,
  orderStatusHistory,
  payments,
  productVariants,
  type ShippingAddressSnapshot,
  shippingMethods,
  shippingRates,
} from "@/db/schema";
import { customerCanCancel, ORDER_STATUS_LABEL, type OrderStatus } from "@/domain/order-status";
import {
  availablePaymentMethods,
  initialOrderStatus,
  PAYMENT_METHOD_LABEL,
  PAYMENT_METHODS,
  PAYMENT_TIMEOUT_MINUTES,
  paymentTimeoutMinutes,
  type PaymentMethod,
} from "@/domain/payment";
import { computeOrderTotals, evaluateCoupon, type OrderTotals, type ShippingMethodRule } from "@/domain/pricing";
import { orderPdfPath, whatsappOrderMessage, whatsappUrl } from "@/domain/whatsapp-order";
import { appUrl, env } from "@/lib/env";
import { formatPrice } from "@/lib/money";
import { type CurrentUser, requireUser } from "@/server/auth";
import { readCartId } from "@/server/cart";
import { notifyStaff, sendEmail } from "@/server/email/send";
import * as templates from "@/server/email/templates";
import { changeOrderStatus, OrderError } from "@/server/order-workflow";
import { payphoneEnabled, startPayphonePayment } from "@/server/payments/service";

export { OrderError };

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Executor = Tx | typeof db;

// ─────────────────────────── Validación ───────────────────────────

export const shippingAddressSchema = z.object({
  recipientName: z.string().trim().min(3, "Escribe el nombre de quien recibe.").max(120),
  phone: z.string().trim().regex(/^\+?[0-9 ]{9,15}$/, "Escribe un teléfono válido (p. ej. 0991234567)."),
  province: z.enum(ECUADOR_PROVINCES, "Elige una provincia."),
  city: z.string().trim().min(2, "Escribe la ciudad.").max(80),
  parish: z.string().trim().max(80).optional(),
  line1: z.string().trim().min(5, "Escribe la calle principal y el número.").max(200),
  line2: z.string().trim().max(200).optional(),
  reference: z.string().trim().max(200).optional(),
  postalCode: z.string().trim().max(10).optional(),
});
export type ShippingAddressInput = z.infer<typeof shippingAddressSchema>;

/** Cédula: 10 dígitos; RUC: 13; pasaporte: libre. consumidor_final no pide datos. */
export const billingSchema = z
  .object({
    documentType: z.enum(["cedula", "ruc", "pasaporte", "consumidor_final"]),
    documentNumber: z.string().trim().max(20).default(""),
    name: z.string().trim().max(160).default(""),
    address: z.string().trim().max(200).optional(),
  })
  .refine((b) => b.documentType !== "cedula" || /^\d{10}$/.test(b.documentNumber), { message: "La cédula tiene 10 dígitos.", path: ["documentNumber"] })
  .refine((b) => b.documentType !== "ruc" || /^\d{13}$/.test(b.documentNumber), { message: "El RUC tiene 13 dígitos.", path: ["documentNumber"] })
  .refine((b) => b.documentType !== "pasaporte" || b.documentNumber.length >= 5, { message: "Escribe el número de pasaporte.", path: ["documentNumber"] })
  .refine((b) => b.documentType === "consumidor_final" || b.name.length >= 3, { message: "Escribe el nombre o la razón social para la factura.", path: ["name"] });

export const placeOrderSchema = z.object({
  shippingMethod: z.string().min(1, "Elige un método de envío."),
  addressId: z.uuid().optional(),
  shippingAddress: shippingAddressSchema.optional(),
  saveAddress: z.boolean().optional(),
  billing: billingSchema.optional(),
  paymentMethod: z.enum(PAYMENT_METHODS, "Elige una forma de pago."),
  couponCode: z.string().trim().max(40).optional(),
  notes: z.string().trim().max(500).optional(),
});
export type PlaceOrderInput = z.input<typeof placeOrderSchema>;

export type PlaceOrderResult =
  | { ok: true; number: number; next: { type: "redirect"; url: string } | { type: "order"; url: string } }
  | { ok: false; error: string; field?: string };

// ─────────────────────────── Envíos ───────────────────────────

export type ShippingOption = {
  code: string;
  name: string;
  description: string;
  priceCents: number;
  freeOverCents: number | null;
  minDays: number | null;
  maxDays: number | null;
  requiresAddress: boolean;
};

/** Métodos de envío activos, con el precio de la provincia si se indica. */
export async function listShippingMethods(province?: string): Promise<ShippingOption[]> {
  const methods = await db.query.shippingMethods.findMany({
    where: eq(shippingMethods.active, true),
    orderBy: [asc(shippingMethods.position)],
    with: { rates: { where: eq(shippingRates.province, province ?? "") } },
  });
  return methods.map((m) => ({
    code: m.code,
    name: m.name,
    description: m.description,
    priceCents: m.rates[0]?.priceCents ?? m.priceCents,
    freeOverCents: m.freeOverCents,
    minDays: m.minDays,
    maxDays: m.maxDays,
    requiresAddress: m.requiresAddress,
  }));
}

async function loadShipping(exec: Executor, code: string, province: string | undefined) {
  const method = await exec.query.shippingMethods.findFirst({
    where: and(eq(shippingMethods.code, code), eq(shippingMethods.active, true)),
    with: { rates: { where: eq(shippingRates.province, province ?? "") } },
  });
  if (!method) throw new OrderError("shipping_unavailable", "Ese método de envío ya no está disponible.");
  const rule: ShippingMethodRule = { priceCents: method.priceCents, freeOverCents: method.freeOverCents, provinceRateCents: method.rates[0]?.priceCents ?? null };
  return { method, rule };
}

async function loadCoupon(exec: Executor, code: string | undefined, userId: string, subtotalCents: number) {
  if (!code) return null;
  const normalized = code.trim().toUpperCase();
  const coupon = await exec.query.coupons.findFirst({ where: eq(coupons.code, normalized) });
  if (!coupon) throw new OrderError("coupon", "Ese cupón no existe.");
  const [[total], [mine]] = await Promise.all([
    exec.select({ n: count() }).from(couponRedemptions).where(eq(couponRedemptions.couponId, coupon.id)),
    exec.select({ n: count() }).from(couponRedemptions).where(and(eq(couponRedemptions.couponId, coupon.id), eq(couponRedemptions.userId, userId))),
  ]);
  const check = evaluateCoupon(coupon, { subtotalCents, now: new Date(), totalRedemptions: total.n, userRedemptions: mine.n });
  if (!check.ok) throw new OrderError("coupon", check.error);
  return { coupon, discountCents: check.discountCents };
}

async function loadCartLines(exec: Executor, cartId: string) {
  return exec.query.cartItems.findMany({
    where: eq(cartItems.cartId, cartId),
    with: { variant: { with: { product: { with: { images: { orderBy: (i, { asc }) => [asc(i.position)], limit: 1 } } } } } },
  });
}

// ─────────────────────────── Checkout ───────────────────────────

export type CheckoutQuote = OrderTotals & {
  couponError?: string;
  paymentMethods: { method: PaymentMethod; label: string }[];
};

/** Resumen de importes para el checkout (se recalcula al cambiar envío, provincia o cupón). */
export async function quoteCheckout(input: { shippingMethod: string; province?: string; couponCode?: string }): Promise<CheckoutQuote> {
  const user = await requireUser("/checkout");
  const cartId = await readCartId();
  const items = cartId ? await loadCartLines(db, cartId) : [];
  const lines = items.map((i) => ({ unitPriceCents: i.variant.priceCents, quantity: i.quantity }));
  const subtotalCents = lines.reduce((s, l) => s + l.unitPriceCents * l.quantity, 0);

  let shipping: ShippingMethodRule | null = null;
  try {
    shipping = (await loadShipping(db, input.shippingMethod, input.province)).rule;
  } catch {
    shipping = null;
  }

  let discountCents = 0;
  let couponError: string | undefined;
  try {
    discountCents = (await loadCoupon(db, input.couponCode, user.id, subtotalCents))?.discountCents ?? 0;
  } catch (error) {
    if (!(error instanceof OrderError)) throw error;
    couponError = error.message;
  }

  const totals = computeOrderTotals({ lines, shipping, discountCents });
  return {
    ...totals,
    couponError,
    paymentMethods: availablePaymentMethods({ totalCents: totals.totalCents, payphoneEnabled }).map((m) => ({ method: m, label: PAYMENT_METHOD_LABEL[m] })),
  };
}

/** Datos para montar la página de checkout. */
export async function getCheckoutOptions() {
  const user = await requireUser("/checkout");
  const saved = await db.query.addresses.findMany({
    where: eq(addresses.userId, user.id),
    orderBy: [desc(addresses.isDefault), desc(addresses.updatedAt)],
  });
  return {
    addresses: saved,
    shippingMethods: await listShippingMethods(saved[0]?.province),
    bankTransferInstructions: bankTransferInstructions(),
    provinces: ECUADOR_PROVINCES,
    billingDefaults: {
      documentType: (user.documentType as BillingSnapshot["documentType"] | null) ?? "consumidor_final",
      documentNumber: user.documentNumber ?? "",
      name: user.name,
    },
  };
}

export function bankTransferInstructions(): string[] {
  return (env.BANK_TRANSFER_INSTRUCTIONS ?? "").split("|").map((l) => l.trim()).filter(Boolean);
}

function toBilling(user: CurrentUser, input: z.infer<typeof billingSchema> | undefined, phone?: string): BillingSnapshot {
  if (!input || input.documentType === "consumidor_final") {
    return { documentType: "consumidor_final", documentNumber: CONSUMIDOR_FINAL_ID, name: "Consumidor final", email: user.email, phone };
  }
  return { documentType: input.documentType, documentNumber: input.documentNumber, name: input.name, email: user.email, phone, address: input.address };
}

function addressRow(a: ShippingAddressInput) {
  return {
    recipientName: a.recipientName,
    phone: a.phone,
    province: a.province,
    city: a.city,
    parish: a.parish || null,
    line1: a.line1,
    line2: a.line2 || null,
    reference: a.reference || null,
    postalCode: a.postalCode || null,
  };
}

/**
 * Crea el pedido a partir del carrito del cliente.
 *
 * Todo en una transacción: relee precios, stock, envío y cupón; descuenta stock con condición
 * (stock >= cantidad) para que dos compras simultáneas no vendan la misma unidad; copia las líneas;
 * registra inventario, historial, cupón e intento de pago; y vacía el carrito.
 * Con Payphone, después prepara el cobro y devuelve la URL a la que llevar al cliente.
 */
export async function placeOrder(input: PlaceOrderInput): Promise<PlaceOrderResult> {
  const user = await requireUser("/checkout");
  if (!user.emailVerified) return { ok: false, error: "Confirma tu correo antes de comprar." };

  const parsed = placeOrderSchema.safeParse(input);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return { ok: false, error: issue.message, field: issue.path.join(".") };
  }
  const data = parsed.data;

  const cartId = await readCartId();
  if (!cartId) return { ok: false, error: "Tu carrito está vacío." };

  // Respaldo del Schedule de Vercel (que en Hobby puede retrasarse): cada compra libera, tras
  // responder al cliente, el stock de pedidos impagos caducados.
  after(() => expireUnpaidOrders().catch((error) => console.error("[orders] expireUnpaidOrders:", error)));

  let created: { id: string; number: number; status: OrderStatus; phone: string | null };
  try {
    created = await db.transaction(async (tx) => {
      // Dirección
      let address: ShippingAddressInput | null = null;
      if (data.addressId) {
        const saved = await tx.query.addresses.findFirst({ where: and(eq(addresses.id, data.addressId), eq(addresses.userId, user.id)) });
        if (!saved) throw new OrderError("shipping_unavailable", "La dirección elegida ya no existe.");
        address = {
          recipientName: saved.recipientName,
          phone: saved.phone,
          province: saved.province as ShippingAddressInput["province"],
          city: saved.city,
          parish: saved.parish ?? undefined,
          line1: saved.line1,
          line2: saved.line2 ?? undefined,
          reference: saved.reference ?? undefined,
          postalCode: saved.postalCode ?? undefined,
        };
      } else if (data.shippingAddress) {
        address = data.shippingAddress;
      }

      const { method, rule } = await loadShipping(tx, data.shippingMethod, address?.province);
      if (method.requiresAddress && !address) throw new OrderError("shipping_unavailable", "Elige o escribe una dirección de envío.");
      const shippingAddress: ShippingAddressSnapshot | null = method.requiresAddress && address ? { ...address, country: "EC" } : null;

      // Carrito
      const items = await loadCartLines(tx, cartId);
      if (items.length === 0) throw new OrderError("empty_cart", "Tu carrito está vacío.");
      for (const item of items) {
        if (item.variant.product.status !== "active") {
          throw new OrderError("unavailable", `"${item.variant.product.name}" ya no está a la venta. Quítalo del carrito para continuar.`);
        }
      }
      const lines = items.map((i) => ({ unitPriceCents: i.variant.priceCents, quantity: i.quantity }));
      const subtotalCents = lines.reduce((s, l) => s + l.unitPriceCents * l.quantity, 0);

      const coupon = await loadCoupon(tx, data.couponCode, user.id, subtotalCents);
      const totals = computeOrderTotals({ lines, shipping: rule, discountCents: coupon?.discountCents });

      if (!availablePaymentMethods({ totalCents: totals.totalCents, payphoneEnabled }).includes(data.paymentMethod)) {
        throw new OrderError("payment_unavailable", "Esa forma de pago no está disponible para este pedido.");
      }

      // Stock: descuento atómico. Si otra compra se llevó la unidad, el UPDATE no afecta filas.
      const stockAfter = new Map<string, number>();
      for (const item of items) {
        const [updated] = await tx
          .update(productVariants)
          .set({ stock: sql`${productVariants.stock} - ${item.quantity}` })
          .where(and(eq(productVariants.id, item.variantId), gte(productVariants.stock, item.quantity)))
          .returning({ stock: productVariants.stock });
        if (!updated) {
          throw new OrderError("out_of_stock", `No queda stock suficiente de "${item.variant.product.name}". Ajusta la cantidad en el carrito.`);
        }
        stockAfter.set(item.variantId, updated.stock);
      }

      const status = initialOrderStatus(data.paymentMethod);
      const phone = address?.phone ?? user.phone ?? undefined;
      const [order] = await tx
        .insert(orders)
        .values({
          userId: user.id,
          status,
          paymentStatus: "unpaid",
          email: user.email,
          phone: phone ?? null,
          shippingAddress,
          billing: toBilling(user, data.billing, phone),
          shippingMethodId: method.id,
          shippingMethodName: method.name,
          subtotalCents: totals.subtotalCents,
          discountCents: totals.discountCents,
          shippingCents: totals.shippingCents,
          taxCents: totals.taxCents,
          taxRateBps: totals.taxRateBps,
          totalCents: totals.totalCents,
          currency: "USD",
          couponCode: coupon?.coupon.code ?? null,
          customerNote: data.notes || null,
        })
        .returning({ id: orders.id, number: orders.number, status: orders.status, phone: orders.phone });

      await tx.insert(orderItems).values(
        items.map((i) => ({
          orderId: order.id,
          variantId: i.variantId,
          productId: i.variant.productId,
          productName: i.variant.product.name,
          variantName: i.variant.name,
          sku: i.variant.sku,
          imageUrl: i.variant.product.images[0]?.url ?? null,
          unitPriceCents: i.variant.priceCents,
          quantity: i.quantity,
          lineTotalCents: i.variant.priceCents * i.quantity,
        })),
      );

      await tx.insert(inventoryMovements).values(
        items.map((i) => ({
          variantId: i.variantId,
          quantityDelta: -i.quantity,
          stockAfter: stockAfter.get(i.variantId)!,
          reason: "order" as const,
          orderId: order.id,
          actorId: user.id,
        })),
      );

      await tx.insert(orderStatusHistory).values({ orderId: order.id, fromStatus: null, toStatus: status, actorId: user.id, note: "Pedido creado" });

      if (coupon) {
        await tx.insert(couponRedemptions).values({ couponId: coupon.coupon.id, orderId: order.id, userId: user.id, discountCents: coupon.discountCents });
      }

      // Intento de pago (Payphone crea el suyo al preparar el cobro). Un pedido de $0 no necesita pago.
      if (data.paymentMethod !== "payphone" && totals.totalCents > 0) {
        await tx.insert(payments).values({
          orderId: order.id,
          provider: data.paymentMethod,
          status: "pending",
          amountCents: totals.totalCents,
          clientTransactionId: `AC${order.number}-${randomUUID().slice(0, 8)}`,
        });
      }

      if (data.saveAddress && data.shippingAddress) {
        const hasDefault = await tx.query.addresses.findFirst({ where: and(eq(addresses.userId, user.id), eq(addresses.isDefault, true)), columns: { id: true } });
        await tx.insert(addresses).values({ userId: user.id, ...addressRow(data.shippingAddress), isDefault: !hasDefault });
      }

      await tx.delete(cartItems).where(eq(cartItems.cartId, cartId));
      await tx.update(carts).set({ updatedAt: sql`now()` }).where(eq(carts.id, cartId));
      return order;
    });
  } catch (error) {
    if (error instanceof OrderError) return { ok: false, error: error.message, field: error.code === "coupon" ? "couponCode" : undefined };
    throw error;
  }

  if (data.paymentMethod === "payphone") {
    try {
      const url = await startPayphonePayment({
        orderId: created.id,
        email: user.email,
        phone: created.phone,
        documentId: data.billing?.documentType === "cedula" ? data.billing.documentNumber : null,
      });
      return { ok: true, number: created.number, next: { type: "redirect", url } };
    } catch (error) {
      console.error(`[orders] no se pudo preparar el pago Payphone del pedido ${created.number}:`, error);
      // El pedido queda pendiente; el cliente puede reintentar el pago desde su detalle.
      return { ok: true, number: created.number, next: { type: "order", url: `/cuenta/pedidos/${created.number}?pago=error` } };
    }
  }

  // WhatsApp, transferencia y contra entrega: confirmación inmediata. (Payphone se confirma al aprobarse el pago.)
  await sendOrderConfirmation(created.id);
  return { ok: true, number: created.number, next: { type: "order", url: `/cuenta/pedidos/${created.number}?nuevo=1` } };
}

/** Enlace de WhatsApp con el pedido escrito, mientras falte coordinar el pago (null si no aplica). */
function orderWhatsappUrl(order: typeof orders.$inferSelect & { items: (typeof orderItems.$inferSelect)[] }, method: PaymentMethod | null, customerName: string) {
  if (order.status !== "pending_payment" || (method ?? "whatsapp") !== "whatsapp") return null;
  return whatsappUrl(env.WHATSAPP_ORDERS_NUMBER, whatsappOrderMessage({ ...order, customerName, pdfUrl: `${appUrl}${orderPdfPath(order.id)}` }));
}

/** Forma de pago de un pedido: la del último intento de cobro. */
export async function paymentMethodOf(orderId: string): Promise<PaymentMethod | null> {
  const p = await db.query.payments.findFirst({ where: eq(payments.orderId, orderId), orderBy: [desc(payments.createdAt)], columns: { provider: true } });
  return (p?.provider as PaymentMethod | undefined) ?? null;
}

/** Email de confirmación al cliente y aviso al equipo. */
export async function sendOrderConfirmation(orderId: string): Promise<void> {
  const order = await db.query.orders.findFirst({ where: eq(orders.id, orderId), with: { items: true, user: { columns: { name: true } } } });
  if (!order) return;
  const method = await paymentMethodOf(orderId);
  const methodLabel = method ? PAYMENT_METHOD_LABEL[method] : "Sin pago";
  await sendEmail(
    order.email,
    templates.orderConfirmation({
      number: order.number,
      customerName: order.user?.name ?? order.billing.name,
      url: `${appUrl}/cuenta/pedidos/${order.number}`,
      items: order.items.map((i) => ({ name: i.variantName !== "Estándar" ? `${i.productName} (${i.variantName})` : i.productName, quantity: i.quantity, unitPriceCents: i.unitPriceCents })),
      subtotalCents: order.subtotalCents,
      shippingCents: order.shippingCents,
      discountCents: order.discountCents,
      taxCents: order.taxCents,
      totalCents: order.totalCents,
      paymentMethodLabel: methodLabel,
      paymentInstructions: method === "bank_transfer" && order.status === "pending_payment" ? [...bankTransferInstructions(), `Referencia: pedido ${order.number}`] : undefined,
      whatsappUrl: orderWhatsappUrl(order, method, order.user?.name ?? order.billing.name) ?? undefined,
    }),
    { template: "order_confirmation", userId: order.userId, orderId },
  );
  await notifyStaff(
    templates.staffNotice({
      title: `Pedido nuevo #${order.number} (${formatPrice(order.totalCents)})`,
      lines: [`Cliente: ${order.email}`, `Pago: ${methodLabel}`, `Estado: ${ORDER_STATUS_LABEL[order.status]}`],
      url: `${appUrl}/admin/pedidos/${order.id}`,
    }),
    { orderId },
  );
}

// ─────────────────────────── Pedidos del cliente ───────────────────────────

export async function listMyOrders() {
  const user = await requireUser("/cuenta/pedidos");
  const rows = await db.query.orders.findMany({
    where: eq(orders.userId, user.id),
    orderBy: [desc(orders.placedAt)],
    with: { items: { columns: { productName: true, quantity: true, imageUrl: true } } },
  });
  return rows.map((o) => ({
    number: o.number,
    status: o.status,
    statusLabel: ORDER_STATUS_LABEL[o.status],
    paymentStatus: o.paymentStatus,
    totalCents: o.totalCents,
    placedAt: o.placedAt,
    itemCount: o.items.reduce((n, i) => n + i.quantity, 0),
    summary: o.items.map((i) => i.productName).slice(0, 3).join(", "),
    images: o.items.map((i) => i.imageUrl).filter((u): u is string => !!u).slice(0, 4),
  }));
}

export async function getMyOrder(number: number) {
  const user = await requireUser(`/cuenta/pedidos/${number}`);
  if (!Number.isInteger(number)) return null;
  const order = await db.query.orders.findFirst({
    where: and(eq(orders.number, number), eq(orders.userId, user.id)),
    with: {
      items: true,
      statusHistory: { orderBy: (h, { asc }) => [asc(h.createdAt)], columns: { toStatus: true, createdAt: true, note: true } },
      payments: {
        orderBy: (p, { desc }) => [desc(p.createdAt)],
        columns: { provider: true, status: true, amountCents: true, cardBrand: true, cardLast4: true, approvedAt: true, createdAt: true },
      },
    },
  });
  if (!order) return null;
  const method = (order.payments[0]?.provider as PaymentMethod | undefined) ?? null;
  return {
    ...order,
    internalNote: undefined, // solo para el equipo
    customerName: user.name,
    whatsappUrl: orderWhatsappUrl(order, method, user.name),
    statusLabel: ORDER_STATUS_LABEL[order.status],
    paymentMethod: method,
    paymentMethodLabel: method ? PAYMENT_METHOD_LABEL[method] : null,
    canCancel: customerCanCancel(order.status),
    canRetryPayment: order.status === "pending_payment" && method === "payphone" && payphoneEnabled,
    paymentInstructions: order.status === "pending_payment" && method === "bank_transfer" ? [...bankTransferInstructions(), `Referencia: pedido ${order.number}`] : [],
    timeline: order.statusHistory.map((h) => ({ status: h.toStatus, label: ORDER_STATUS_LABEL[h.toStatus], at: h.createdAt, note: h.note })),
  };
}

/** Datos del PDF. Sin sesión: quien tiene el id aleatorio (del chat o del panel) puede verlo. */
export async function getOrderForPdf(id: string) {
  if (!z.uuid().safeParse(id).success) return null;
  const order = await db.query.orders.findFirst({
    where: eq(orders.id, id),
    columns: { internalNote: false },
    with: { items: true, user: { columns: { name: true } } },
  });
  return order ? { ...order, customerName: order.user?.name ?? order.billing.name } : null;
}

export async function cancelMyOrder(number: number, reason?: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const user = await requireUser();
  const order = await db.query.orders.findFirst({ where: and(eq(orders.number, number), eq(orders.userId, user.id)), columns: { id: true, status: true } });
  if (!order) return { ok: false, error: "No encontramos ese pedido." };
  if (!customerCanCancel(order.status)) return { ok: false, error: "Este pedido ya está en preparación o en camino. Escríbenos desde Soporte." };
  try {
    await changeOrderStatus(order.id, "cancelled", { actor: { id: user.id, role: user.role }, note: reason?.trim().slice(0, 300) || "Cancelado por el cliente" });
    return { ok: true };
  } catch (error) {
    if (error instanceof OrderError) return { ok: false, error: error.message };
    throw error;
  }
}

/** Vuelve a generar el enlace de pago de Payphone para un pedido pendiente. */
export async function retryPayment(number: number): Promise<{ ok: true; url: string } | { ok: false; error: string }> {
  const user = await requireUser();
  const order = await db.query.orders.findFirst({ where: and(eq(orders.number, number), eq(orders.userId, user.id)) });
  if (!order || order.status !== "pending_payment" || (await paymentMethodOf(order.id)) !== "payphone") {
    return { ok: false, error: "Este pedido no tiene un pago pendiente con tarjeta." };
  }
  try {
    const url = await startPayphonePayment({
      orderId: order.id,
      email: user.email,
      phone: order.phone,
      documentId: order.billing.documentType === "cedula" ? order.billing.documentNumber : null,
    });
    return { ok: true, url };
  } catch {
    return { ok: false, error: "La pasarela de pago no responde. Inténtalo en unos minutos." };
  }
}

// ─────────────────────────── Tareas programadas ───────────────────────────

/**
 * Cancela pedidos impagos pasado su plazo (WhatsApp 7 días, Payphone 1 h, transferencia 48 h) y devuelve el stock.
 * Lo llaman /api/cron/pedidos (Vercel Schedules) y cada compra nueva (con after()).
 */
export async function expireUnpaidOrders(now = new Date()): Promise<number> {
  const minTimeout = Math.min(...Object.values(PAYMENT_TIMEOUT_MINUTES).filter((m): m is number => m !== null));
  const candidates = await db
    .select({ id: orders.id, placedAt: orders.placedAt })
    .from(orders)
    .where(and(eq(orders.status, "pending_payment"), lt(orders.placedAt, new Date(now.getTime() - minTimeout * 60_000))));
  if (candidates.length === 0) return 0;

  const lastPayments = await db
    .selectDistinctOn([payments.orderId], { orderId: payments.orderId, provider: payments.provider })
    .from(payments)
    .where(inArray(payments.orderId, candidates.map((c) => c.id)))
    .orderBy(payments.orderId, desc(payments.createdAt));
  const providerOf = new Map(lastPayments.map((p) => [p.orderId, p.provider as PaymentMethod]));

  let cancelled = 0;
  for (const o of candidates) {
    const timeout = paymentTimeoutMinutes(providerOf.get(o.id));
    if (timeout === null || now.getTime() - o.placedAt.getTime() < timeout * 60_000) continue;
    try {
      await changeOrderStatus(o.id, "cancelled", { actor: null, note: "Cancelado automáticamente: no se recibió el pago a tiempo" });
      cancelled++;
    } catch (error) {
      if (!(error instanceof OrderError)) throw error;
    }
  }
  return cancelled;
}
