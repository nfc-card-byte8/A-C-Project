import "server-only";
import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { inventoryMovements, orderItems, orders, orderStatusHistory, payments, productVariants } from "@/db/schema";
import { canTransition, ORDER_STATUS_LABEL, releasesStock, type OrderStatus } from "@/domain/order-status";
import type { Role } from "@/domain/permissions";
import { appUrl } from "@/lib/env";
import { audit } from "@/server/audit";
import { sendEmail } from "@/server/email/send";
import * as templates from "@/server/email/templates";

export class OrderError extends Error {
  constructor(
    readonly code:
      | "empty_cart"
      | "unavailable"
      | "out_of_stock"
      | "payment_unavailable"
      | "shipping_unavailable"
      | "coupon"
      | "not_found"
      | "invalid_transition",
    message: string,
  ) {
    super(message);
    this.name = "OrderError";
  }
}

/** Estados que se avisan al cliente por email. */
const NOTIFY: ReadonlySet<OrderStatus> = new Set(["paid", "shipped", "delivered", "cancelled", "refunded"]);

/** Columna de fecha que se rellena al llegar a cada estado. */
const STAMP: Partial<Record<OrderStatus, "paidAt" | "shippedAt" | "deliveredAt" | "cancelledAt">> = {
  paid: "paidAt",
  shipped: "shippedAt",
  delivered: "deliveredAt",
  cancelled: "cancelledAt",
};

export type StatusChangeOptions = {
  /** null = sistema (pasarela, tarea programada). */
  actor: { id: string; role: Role } | null;
  note?: string;
  carrier?: string;
  trackingNumber?: string;
  notify?: boolean;
};

/**
 * Único punto por el que cambia el estado de un pedido (cliente, panel, pasarela, tareas programadas).
 * Bloquea la fila, valida la transición, devuelve stock si se cancela, actualiza payment_status,
 * deja historial y auditoría, y avisa al cliente.
 */
export async function changeOrderStatus(orderId: string, to: OrderStatus, opts: StatusChangeOptions): Promise<void> {
  const changed = await db.transaction(async (tx) => {
    const [order] = await tx.select().from(orders).where(eq(orders.id, orderId)).for("update");
    if (!order) throw new OrderError("not_found", "No encontramos ese pedido.");
    if (order.status === to) return null; // idempotente (p. ej. el retorno de Payphone llega dos veces)
    if (!canTransition(order.status, to)) {
      throw new OrderError("invalid_transition", `No se puede pasar de "${ORDER_STATUS_LABEL[order.status]}" a "${ORDER_STATUS_LABEL[to]}".`);
    }

    if (releasesStock(to)) {
      const items = await tx.select().from(orderItems).where(eq(orderItems.orderId, orderId));
      for (const item of items) {
        if (!item.variantId) continue;
        const [v] = await tx
          .update(productVariants)
          .set({ stock: sql`${productVariants.stock} + ${item.quantity}` })
          .where(eq(productVariants.id, item.variantId))
          .returning({ stock: productVariants.stock });
        if (!v) continue;
        await tx.insert(inventoryMovements).values({
          variantId: item.variantId,
          quantityDelta: item.quantity,
          stockAfter: v.stock,
          reason: "cancel",
          orderId,
          actorId: opts.actor?.id ?? null,
          note: `Pedido #${order.number} cancelado`,
        });
      }
      await tx.update(payments).set({ status: "cancelled" }).where(and(eq(payments.orderId, orderId), eq(payments.status, "pending")));
    }

    const stamp = STAMP[to];
    await tx
      .update(orders)
      .set({
        status: to,
        ...(stamp ? { [stamp]: new Date() } : {}),
        ...(to === "paid" ? { paymentStatus: "paid" as const } : {}),
        ...(to === "refunded" ? { paymentStatus: "refunded" as const } : {}),
        ...(to === "cancelled" ? { cancelReason: opts.note ?? null } : {}),
        ...(opts.carrier ? { carrier: opts.carrier } : {}),
        ...(opts.trackingNumber ? { trackingNumber: opts.trackingNumber } : {}),
      })
      .where(eq(orders.id, orderId));
    await tx.insert(orderStatusHistory).values({ orderId, fromStatus: order.status, toStatus: to, actorId: opts.actor?.id ?? null, note: opts.note ?? null });
    if (opts.actor && opts.actor.role !== "customer") {
      await audit(
        { actor: opts.actor, action: "order.status_change", entityType: "order", entityId: orderId, before: { status: order.status }, after: { status: to, note: opts.note, trackingNumber: opts.trackingNumber } },
        tx,
      );
    }
    return order;
  });

  if (changed && (opts.notify ?? NOTIFY.has(to))) {
    await sendEmail(
      changed.email,
      templates.orderStatusChanged({
        number: changed.number,
        customerName: changed.billing?.name ?? changed.shippingAddress?.recipientName ?? "",
        statusLabel: ORDER_STATUS_LABEL[to],
        url: `${appUrl}/cuenta/pedidos/${changed.number}`,
        note: to === "cancelled" ? opts.note : undefined,
        trackingNumber: opts.trackingNumber,
      }),
      { template: `order_${to}`, userId: changed.userId, orderId },
    );
  }
}
