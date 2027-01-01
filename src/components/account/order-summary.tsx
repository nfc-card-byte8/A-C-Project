import Link from "next/link";
import { formatDateTime } from "@/lib/ecuador";
import { ORDER_STATUS, PAYMENT_METHOD, statusInfo } from "@/lib/labels";
import { formatPrice } from "@/lib/money";
import { Badge } from "../ui/badge";
import { cardClass, focusRing } from "../ui/styles";
import { cn } from "@/lib/cn";

export type OrderListItem = {
  number: number;
  status: string;
  placedAt: Date | string;
  totalCents: number;
  itemCount: number;
};

export function OrderList({ orders, hrefFor }: { orders: OrderListItem[]; hrefFor: (n: number) => string }) {
  return (
    <ul className={cn(cardClass, "divide-y divide-line")}>
      {orders.map((o) => {
        const s = statusInfo(ORDER_STATUS, o.status);
        return (
          <li key={o.number}>
            <Link href={hrefFor(o.number)} className={cn("flex flex-wrap items-center gap-x-4 gap-y-1 p-4 hover:bg-mist", focusRing)}>
              <span className="font-semibold">Pedido #{o.number}</span>
              <Badge tone={s.tone}>{s.label}</Badge>
              <span className="w-full text-sm text-ink-soft sm:w-auto">{formatDateTime(o.placedAt)}</span>
              <span className="text-sm text-ink-soft">
                {o.itemCount} {o.itemCount === 1 ? "artículo" : "artículos"}
              </span>
              <span className="ml-auto font-semibold">{formatPrice(o.totalCents)}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export type OrderDetailData = {
  number: number;
  status: string;
  placedAt: Date | string;
  paymentMethod?: string | null;
  shippingMethodName?: string | null;
  carrier?: string | null;
  trackingNumber?: string | null;
  shippingAddress?: {
    recipientName?: string;
    name?: string;
    line1: string;
    line2?: string | null;
    city: string;
    province: string;
    reference?: string | null;
    phone?: string | null;
  } | null;
  items: { productName: string; variantName: string; sku: string; quantity: number; unitPriceCents: number }[];
  subtotalCents: number;
  discountCents?: number;
  shippingCents: number;
  taxCents?: number;
  totalCents: number;
  history?: { status: string; createdAt: Date | string; note?: string | null }[];
};

const STEPS = ["pending_payment", "paid", "preparing", "shipped", "delivered"];

/** Línea de progreso del pedido (no se muestra para cancelados o reembolsados). */
export function OrderProgress({ status }: { status: string }) {
  const current = STEPS.indexOf(status);
  if (current === -1) return null;
  return (
    <ol className="grid grid-cols-5 gap-1 text-center text-[11px] sm:text-xs" aria-label="Progreso del pedido">
      {STEPS.map((step, i) => (
        <li key={step} aria-current={i === current ? "step" : undefined}>
          <div className={cn("mb-1.5 h-1.5 rounded-full", i <= current ? "bg-brand" : "bg-stone-200")} />
          <span className={i <= current ? "font-medium text-ink" : "text-ink-soft"}>
            {ORDER_STATUS[step].label}
          </span>
        </li>
      ))}
    </ol>
  );
}

/** Estado, progreso y seguimiento del pedido. */
export function OrderStatusCard({ order, children }: { order: OrderDetailData; children?: React.ReactNode }) {
  const s = statusInfo(ORDER_STATUS, order.status);
  return (
    <div className={cn(cardClass, "space-y-4 p-5")}>
      <div className="flex flex-wrap items-center gap-3">
        <Badge tone={s.tone}>{s.label}</Badge>
        <span className="text-sm text-ink-soft">Realizado el {formatDateTime(order.placedAt)}</span>
      </div>
      <OrderProgress status={order.status} />
      {order.trackingNumber && (
        <p className="text-sm">
          Seguimiento{order.carrier ? ` (${order.carrier})` : ""}: <span className="font-mono font-medium">{order.trackingNumber}</span>
        </p>
      )}
      {children}
    </div>
  );
}

export function OrderTotals({ order }: { order: OrderDetailData }) {
  return (
    <dl className="mt-3 space-y-1 border-t border-line pt-3 text-sm">
      <Row label="Subtotal" value={formatPrice(order.subtotalCents)} />
      {!!order.discountCents && <Row label="Descuento" value={`−${formatPrice(order.discountCents)}`} />}
      <Row label="Envío" value={order.shippingCents ? formatPrice(order.shippingCents) : "Gratis"} />
      {!!order.taxCents && <Row label="IVA incluido" value={formatPrice(order.taxCents)} muted />}
      <div className="flex justify-between pt-1 text-base font-semibold">
        <dt>Total</dt>
        <dd>{formatPrice(order.totalCents)}</dd>
      </div>
    </dl>
  );
}

export function OrderHistory({ history }: { history: OrderDetailData["history"] }) {
  if (!history?.length) return null;
  return (
    <section aria-labelledby="historial" className={cn(cardClass, "p-5 text-sm")}>
      <h2 id="historial" className="mb-2 font-semibold">
        Historial
      </h2>
      <ol className="space-y-2">
        {history.map((h, i) => (
          <li key={i}>
            <p className="font-medium">{statusInfo(ORDER_STATUS, h.status).label}</p>
            <p className="text-xs text-ink-soft">{formatDateTime(h.createdAt)}</p>
            {h.note && <p className="text-ink-soft">{h.note}</p>}
          </li>
        ))}
      </ol>
    </section>
  );
}

export function OrderDetail({ order, actions }: { order: OrderDetailData; actions?: React.ReactNode }) {
  const addr = order.shippingAddress;
  return (
    <div className="space-y-6">
      <OrderStatusCard order={order}>{actions}</OrderStatusCard>

      <div className="grid gap-6 md:grid-cols-[1fr_300px]">
        <section aria-labelledby="articulos" className={cn(cardClass, "p-5")}>
          <h2 id="articulos" className="mb-3 font-semibold">
            Artículos
          </h2>
          <ul className="divide-y divide-line">
            {order.items.map((it) => (
              <li key={it.sku} className="flex justify-between gap-4 py-3 text-sm">
                <div>
                  <p className="font-medium">{it.productName}</p>
                  <p className="text-ink-soft">
                    {it.variantName !== "Estándar" && `${it.variantName} · `}
                    {it.quantity} × {formatPrice(it.unitPriceCents)}
                  </p>
                </div>
                <p className="font-medium">{formatPrice(it.unitPriceCents * it.quantity)}</p>
              </li>
            ))}
          </ul>
          <OrderTotals order={order} />
        </section>

        <div className="space-y-4">
          {addr && (
            <section aria-labelledby="entrega" className={cn(cardClass, "p-5 text-sm")}>
              <h2 id="entrega" className="mb-2 font-semibold">
                Entrega
              </h2>
              {order.shippingMethodName && <p className="mb-1 text-ink-soft">{order.shippingMethodName}</p>}
              <address className="not-italic leading-relaxed">
                {addr.recipientName ?? addr.name}
                <br />
                {addr.line1}
                {addr.line2 && `, ${addr.line2}`}
                <br />
                {addr.city}, {addr.province}
                {addr.reference && (
                  <>
                    <br />
                    <span className="text-ink-soft">Ref.: {addr.reference}</span>
                  </>
                )}
                {addr.phone && (
                  <>
                    <br />
                    {addr.phone}
                  </>
                )}
              </address>
            </section>
          )}
          {order.paymentMethod && (
            <section aria-labelledby="pago" className={cn(cardClass, "p-5 text-sm")}>
              <h2 id="pago" className="mb-2 font-semibold">
                Pago
              </h2>
              <p>{PAYMENT_METHOD[order.paymentMethod] ?? order.paymentMethod}</p>
            </section>
          )}
          <OrderHistory history={order.history} />
        </div>
      </div>
    </div>
  );
}

function Row({ label, value, muted }: { label: string; value: string; muted?: boolean }) {
  return (
    <div className={cn("flex justify-between", muted && "text-ink-soft")}>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}
