import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { OrderDetail } from "@/components/account/order-summary";
import { ConfirmPaymentForm, InternalNoteForm, OrderStatusForm, RefundForm } from "@/components/admin/order-forms";
import { PageHeader } from "@/components/panel/panel-layout";
import { ReceiptIcon } from "@/components/ui/icons";
import { Badge } from "@/components/ui/badge";
import { buttonClass, cardClass } from "@/components/ui/styles";
import { orderPdfPath } from "@/domain/whatsapp-order";
import { cn } from "@/lib/cn";
import { formatDateTime } from "@/lib/ecuador";
import { BILLING_DOCUMENT, PAYMENT_METHOD, PAYMENT_STATUS, statusInfo, TICKET_STATUS } from "@/lib/labels";
import { formatPrice } from "@/lib/money";
import { getOrder } from "@/server/admin/orders";
import Loading from "../../loading";
import { confirmPaymentAction, internalNoteAction, refundAction, updateOrderStatusAction } from "../../actions";

export const metadata: Metadata = { title: "Pedido" };

const PAYMENT_ROW_STATUS: Record<string, string> = {
  pending: "pendiente",
  approved: "aprobado",
  rejected: "rechazado",
  cancelled: "cancelado",
  refunded: "reembolsado",
};

async function Order({ params }: { params: PageProps<"/admin/pedidos/[id]">["params"] }) {
  const { id } = await params;
  const order = await getOrder(id);
  if (!order) notFound();
  const pay = statusInfo(PAYMENT_STATUS, order.paymentStatus);
  const lastPayment = order.payments[0];
  const manualPending =
    lastPayment && lastPayment.status === "pending" && ["whatsapp", "bank_transfer", "cash_on_delivery"].includes(lastPayment.provider);

  return (
    <>
      <PageHeader
        title={`Pedido #${order.number}`}
        description={
          <span className="flex flex-wrap items-center gap-2">
            {order.user ? (
              <Link href={`/admin/clientes/${order.user.id}`} className="text-brand hover:underline">
                {order.user.name}
              </Link>
            ) : (
              order.email
            )}
            · {order.email}
            {order.phone && ` · ${order.phone}`}
            <Badge tone={pay.tone}>{pay.label}</Badge>
          </span>
        }
      />
      <a href={orderPdfPath(order.id)} target="_blank" rel="noopener" className={buttonClass("secondary", "mb-6")}>
        <ReceiptIcon />
        Ver pedido en PDF
      </a>
      <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
        <OrderDetail
          order={{
            ...order,
            paymentMethod: lastPayment?.provider ?? null,
            history: order.statusHistory.map((h) => ({
              status: h.toStatus,
              createdAt: h.createdAt,
              note: [h.note, h.actor ? `por ${h.actor.name}` : null].filter(Boolean).join(" · ") || null,
            })),
          }}
        />
        <div className="space-y-4">
          <section aria-labelledby="estado" className={cn(cardClass, "p-5")}>
            <h2 id="estado" className="mb-3 font-semibold">
              Cambiar estado
            </h2>
            {order.nextStatuses.length === 0 ? (
              <p className="text-sm text-ink-soft">Este pedido ya está cerrado.</p>
            ) : (
              <OrderStatusForm action={updateOrderStatusAction} orderId={order.id} options={order.nextStatuses.filter((s) => s.status !== "refunded")} />
            )}
          </section>

          {manualPending && (
            <section aria-labelledby="cobro" className={cn(cardClass, "p-5")}>
              <h2 id="cobro" className="mb-1 font-semibold">
                Confirmar cobro
              </h2>
              <p className="mb-3 text-sm text-ink-soft">
                {PAYMENT_METHOD[lastPayment.provider]}: {formatPrice(lastPayment.amountCents)}. Confírmalo cuando el dinero esté en la cuenta.
              </p>
              <ConfirmPaymentForm action={confirmPaymentAction} orderId={order.id} />
            </section>
          )}

          <section aria-labelledby="factura" className={cn(cardClass, "p-5 text-sm")}>
            <h2 id="factura" className="mb-2 font-semibold">
              Facturación
            </h2>
            <p>{BILLING_DOCUMENT[order.billing.documentType]}: {order.billing.documentNumber}</p>
            <p>{order.billing.name}</p>
            {order.customerNote && <p className="mt-2 rounded-sm bg-mist p-2">Nota del cliente: {order.customerNote}</p>}
          </section>

          <section aria-labelledby="pagos" className={cn(cardClass, "p-5 text-sm")}>
            <h2 id="pagos" className="mb-2 font-semibold">
              Pagos y reembolsos
            </h2>
            <ul className="space-y-2">
              {order.payments.map((p) => (
                <li key={p.id}>
                  {PAYMENT_METHOD[p.provider] ?? p.provider} · {formatPrice(p.amountCents)} ·{" "}
                  <span className="font-medium">{PAYMENT_ROW_STATUS[p.status] ?? p.status}</span>
                  {p.cardBrand && ` · ${p.cardBrand} ****${p.cardLast4}`}
                  <span className="block text-xs text-ink-soft">{formatDateTime(p.createdAt)}</span>
                </li>
              ))}
              {order.refunds.map((r) => (
                <li key={r.id} className="text-red-800">
                  Reembolso {formatPrice(r.amountCents)} · {r.reason}
                </li>
              ))}
            </ul>
            {order.canRefund && order.paymentStatus !== "unpaid" && order.paymentStatus !== "refunded" && (
              <details className="mt-3">
                <summary className="cursor-pointer text-brand">Registrar reembolso</summary>
                <div className="mt-3">
                  <RefundForm action={refundAction} orderId={order.id} maxCents={(lastPayment?.amountCents ?? 0) - order.refundedCents} />
                </div>
              </details>
            )}
          </section>

          <section aria-labelledby="nota" className={cn(cardClass, "p-5")}>
            <h2 id="nota" className="mb-2 font-semibold">
              Nota interna
            </h2>
            <InternalNoteForm action={internalNoteAction} orderId={order.id} defaultValue={order.internalNote ?? ""} />
          </section>

          {order.tickets.length > 0 && (
            <section aria-labelledby="tickets" className={cn(cardClass, "p-5 text-sm")}>
              <h2 id="tickets" className="mb-2 font-semibold">
                Consultas de soporte
              </h2>
              <ul className="space-y-1">
                {order.tickets.map((t) => (
                  <li key={t.id}>
                    <Link href={`/soporte/tickets/${t.id}`} className="text-brand hover:underline">
                      #{t.number} {t.subject}
                    </Link>{" "}
                    · {statusInfo(TICKET_STATUS, t.status).label}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
    </>
  );
}

export default function AdminOrderPage(props: PageProps<"/admin/pedidos/[id]">) {
  return (
    <Suspense fallback={<Loading />}>
      <Order params={props.params} />
    </Suspense>
  );
}
