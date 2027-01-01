import Image from "next/image";
import { cn } from "@/lib/cn";
import { formatDateTime } from "@/lib/ecuador";
import { PAYMENT_METHOD } from "@/lib/labels";
import { formatPrice } from "@/lib/money";
import { cardClass } from "../ui/styles";
import { type OrderDetailData, OrderTotals } from "./order-summary";

const DOCUMENT: Record<string, string> = { cedula: "Cédula", ruc: "RUC", pasaporte: "Pasaporte" };

export type OrderReceiptData = OrderDetailData & {
  email: string;
  customerName: string;
  billing: { documentType: string; documentNumber: string; name: string };
  customerNote?: string | null;
};

/** Nota de pedido con formato de factura. No es un comprobante electrónico del SRI, y así lo indica. */
export function OrderReceipt({ order }: { order: OrderReceiptData }) {
  const addr = order.shippingAddress;
  const { billing } = order;
  return (
    <section aria-labelledby="nota-pedido" className={cn(cardClass, "overflow-hidden")}>
      <header className="flex flex-wrap items-center justify-between gap-4 border-b-2 border-brand p-5 sm:px-8 sm:py-6">
        <div className="flex items-center gap-3">
          <Image src="/logo.png" alt="" width={56} height={56} />
          <div>
            <p className="font-display text-2xl font-semibold leading-tight">A/C Project</p>
            <p className="text-sm text-ink-soft">Ecuador</p>
          </div>
        </div>
        <div className="sm:text-right">
          <h2 id="nota-pedido" className="font-display text-2xl font-medium leading-tight">
            Nota de pedido
          </h2>
          <p className="text-sm">
            <span className="font-semibold">N.º {order.number}</span>
            <span className="text-ink-soft"> · {formatDateTime(order.placedAt)}</span>
          </p>
        </div>
      </header>

      <div className="grid gap-6 border-b border-line p-5 text-sm leading-relaxed sm:grid-cols-2 sm:px-8">
        <div>
          <h3 className="mb-1 font-semibold">Cliente</h3>
          <p>{order.customerName}</p>
          <p>
            {DOCUMENT[billing.documentType]
              ? `${billing.name !== order.customerName ? `${billing.name}, ` : ""}${DOCUMENT[billing.documentType]}: ${billing.documentNumber}`
              : "Consumidor final"}
          </p>
          <p className="break-words text-ink-soft">{order.email}</p>
        </div>
        <div>
          <h3 className="mb-1 font-semibold">Entrega</h3>
          {order.shippingMethodName && <p>{order.shippingMethodName}</p>}
          {addr && (
            <address className="not-italic text-ink-soft">
              {addr.recipientName ?? addr.name}
              {addr.phone && `, ${addr.phone}`}
              <br />
              {addr.line1}
              {addr.line2 && `, ${addr.line2}`}
              <br />
              {addr.city}, {addr.province}
              {addr.reference && (
                <>
                  <br />
                  Ref.: {addr.reference}
                </>
              )}
            </address>
          )}
        </div>
      </div>

      <div className="p-5 sm:px-8">
        <table className="w-full text-sm">
          <caption className="sr-only">Productos del pedido</caption>
          <thead>
            <tr className="border-b border-line text-left text-ink-soft">
              <th scope="col" className="pb-2 font-medium">Producto</th>
              <th scope="col" className="px-2 pb-2 text-center font-medium">Cant.</th>
              <th scope="col" className="hidden px-2 pb-2 text-right font-medium sm:table-cell">Precio</th>
              <th scope="col" className="pb-2 text-right font-medium">Importe</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {order.items.map((it) => (
              <tr key={it.sku} className="align-top">
                <td className="py-3">
                  <p className="font-medium">{it.productName}</p>
                  {it.variantName !== "Estándar" && <p className="text-ink-soft">{it.variantName}</p>}
                </td>
                <td className="px-2 py-3 text-center">{it.quantity}</td>
                <td className="hidden px-2 py-3 text-right sm:table-cell">{formatPrice(it.unitPriceCents)}</td>
                <td className="py-3 text-right font-medium">{formatPrice(it.unitPriceCents * it.quantity)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="ml-auto sm:max-w-xs">
          <OrderTotals order={order} />
        </div>
        {order.customerNote && <p className="mt-5 rounded-sm bg-mist p-3 text-sm">Nota: {order.customerNote}</p>}
      </div>

      <footer className="border-t border-line bg-mist px-5 py-4 text-xs text-ink-soft sm:px-8">
        {order.paymentMethod && <p>Forma de pago: {PAYMENT_METHOD[order.paymentMethod] ?? order.paymentMethod}.</p>}
        <p>Este documento resume tu pedido. No es una factura electrónica del SRI.</p>
      </footer>
    </section>
  );
}
