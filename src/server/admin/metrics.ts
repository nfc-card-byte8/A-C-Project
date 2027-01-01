import "server-only";
import { and, asc, count, desc, eq, gte, inArray, lt, lte, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { orderItems, orders, payments, products, productVariants, supportTickets, users } from "@/db/schema";
import { requirePermission } from "@/server/auth";

/**
 * Métricas del panel de administración. Las ventas cuentan pedidos COBRADOS (payment_status paid o
 * parcialmente reembolsado) por fecha de cobro; los reembolsos parciales no se restan.
 * Los días se agrupan en hora de Ecuador (America/Guayaquil, UTC-5).
 */

const TZ = "America/Guayaquil";
const PAID = ["paid", "partially_refunded"] as const;

export type DashboardRange = { from: Date; to: Date };

/** Últimos N días hasta ahora (por defecto 30). */
export function lastDays(days = 30, now = new Date()): DashboardRange {
  return { from: new Date(now.getTime() - days * 86_400_000), to: now };
}

function previousRange(r: DashboardRange): DashboardRange {
  const span = r.to.getTime() - r.from.getTime();
  return { from: new Date(r.from.getTime() - span), to: r.from };
}

async function salesSummary(r: DashboardRange) {
  const paidInRange = and(inArray(orders.paymentStatus, [...PAID]), gte(orders.paidAt, r.from), lt(orders.paidAt, r.to));
  const [[row], [units]] = await Promise.all([
    db
      .select({
        revenueCents: sql<number>`coalesce(sum(${orders.totalCents}), 0)::int`,
        taxCents: sql<number>`coalesce(sum(${orders.taxCents}), 0)::int`,
        orders: sql<number>`count(*)::int`,
      })
      .from(orders)
      .where(paidInRange),
    db
      .select({ n: sql<number>`coalesce(sum(${orderItems.quantity}), 0)::int` })
      .from(orderItems)
      .innerJoin(orders, eq(orders.id, orderItems.orderId))
      .where(paidInRange),
  ]);
  return { ...row, units: units.n, averageOrderCents: row.orders ? Math.round(row.revenueCents / row.orders) : 0 };
}

function change(current: number, previous: number): number | null {
  if (previous === 0) return current === 0 ? 0 : null;
  return Math.round(((current - previous) / previous) * 1000) / 10;
}

export async function getDashboardStats(range: DashboardRange = lastDays(30)) {
  await requirePermission("metrics:read");
  const prev = previousRange(range);

  const [
    current,
    previous,
    newCustomers,
    newCustomersPrev,
    byDay,
    byStatus,
    topProducts,
    lowStock,
    paymentMix,
    byProvince,
    pendingPayments,
    toShip,
    openTickets,
    failedPayments,
  ] = await Promise.all([
    salesSummary(range),
    salesSummary(prev),
    db.select({ n: count() }).from(users).where(and(eq(users.role, "customer"), gte(users.createdAt, range.from), lt(users.createdAt, range.to))),
    db.select({ n: count() }).from(users).where(and(eq(users.role, "customer"), gte(users.createdAt, prev.from), lt(users.createdAt, prev.to))),
    // Ventas por día (serie para el gráfico)
    db
      .select({
        day: sql<string>`to_char(date_trunc('day', ${orders.paidAt} at time zone ${TZ}), 'YYYY-MM-DD')`.as("day"),
        revenueCents: sql<number>`sum(${orders.totalCents})::int`,
        orders: sql<number>`count(*)::int`,
      })
      .from(orders)
      .where(and(inArray(orders.paymentStatus, [...PAID]), gte(orders.paidAt, range.from), lt(orders.paidAt, range.to)))
      .groupBy(sql`day`)
      .orderBy(sql`day`),
    // Pedidos creados en el periodo por estado
    db
      .select({ status: orders.status, n: sql<number>`count(*)::int` })
      .from(orders)
      .where(and(gte(orders.placedAt, range.from), lt(orders.placedAt, range.to)))
      .groupBy(orders.status),
    // Productos más vendidos
    db
      .select({
        productId: orderItems.productId,
        name: orderItems.productName,
        units: sql<number>`sum(${orderItems.quantity})::int`,
        revenueCents: sql<number>`sum(${orderItems.lineTotalCents})::int`,
      })
      .from(orderItems)
      .innerJoin(orders, eq(orders.id, orderItems.orderId))
      .where(and(inArray(orders.paymentStatus, [...PAID]), gte(orders.paidAt, range.from), lt(orders.paidAt, range.to)))
      .groupBy(orderItems.productId, orderItems.productName)
      .orderBy(desc(sql`sum(${orderItems.quantity})`))
      .limit(10),
    // Poco stock (productos activos)
    db
      .select({
        variantId: productVariants.id,
        productId: products.id,
        name: products.name,
        variantName: productVariants.name,
        sku: productVariants.sku,
        stock: productVariants.stock,
        threshold: productVariants.lowStockThreshold,
      })
      .from(productVariants)
      .innerJoin(products, eq(products.id, productVariants.productId))
      .where(and(eq(products.status, "active"), lte(productVariants.stock, productVariants.lowStockThreshold)))
      .orderBy(asc(productVariants.stock), asc(products.name))
      .limit(20),
    // Formas de pago (cobros aprobados)
    db
      .select({ provider: payments.provider, n: sql<number>`count(*)::int`, amountCents: sql<number>`sum(${payments.amountCents})::int` })
      .from(payments)
      .where(and(eq(payments.status, "approved"), gte(payments.approvedAt, range.from), lt(payments.approvedAt, range.to)))
      .groupBy(payments.provider),
    // Ventas por provincia
    db
      .select({
        province: sql<string>`coalesce(${orders.shippingAddress}->>'province', 'Retiro en tienda')`.as("province"),
        orders: sql<number>`count(*)::int`,
        revenueCents: sql<number>`sum(${orders.totalCents})::int`,
      })
      .from(orders)
      .where(and(inArray(orders.paymentStatus, [...PAID]), gte(orders.paidAt, range.from), lt(orders.paidAt, range.to)))
      .groupBy(sql`province`)
      .orderBy(desc(sql`sum(${orders.totalCents})`)),
    // Pendientes de acción (no dependen del periodo)
    db
      .select({ n: count() })
      .from(orders)
      .innerJoin(payments, and(eq(payments.orderId, orders.id), eq(payments.status, "pending"), inArray(payments.provider, ["whatsapp", "bank_transfer"])))
      .where(eq(orders.status, "pending_payment")),
    db.select({ n: count() }).from(orders).where(inArray(orders.status, ["paid", "preparing"])),
    db.select({ n: count() }).from(supportTickets).where(inArray(supportTickets.status, ["open", "waiting_support"])),
    db.select({ n: count() }).from(payments).where(and(eq(payments.status, "rejected"), gte(payments.updatedAt, range.from), lt(payments.updatedAt, range.to))),
  ]);

  return {
    range,
    sales: {
      revenueCents: current.revenueCents,
      revenueChangePct: change(current.revenueCents, previous.revenueCents),
      orders: current.orders,
      ordersChangePct: change(current.orders, previous.orders),
      averageOrderCents: current.averageOrderCents,
      units: current.units,
      taxCents: current.taxCents,
      newCustomers: newCustomers[0].n,
      newCustomersChangePct: change(newCustomers[0].n, newCustomersPrev[0].n),
    },
    revenueByDay: byDay,
    ordersByStatus: Object.fromEntries(byStatus.map((s) => [s.status, s.n])),
    topProducts,
    lowStock,
    paymentMix,
    revenueByProvince: byProvince,
    todo: {
      paymentsToConfirm: pendingPayments[0].n,
      ordersToShip: toShip[0].n,
      ticketsWaiting: openTickets[0].n,
      rejectedPayments: failedPayments[0].n,
    },
  };
}

export type DashboardStats = Awaited<ReturnType<typeof getDashboardStats>>;
