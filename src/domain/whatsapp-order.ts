/** Pedido por WhatsApp: el cliente envía su pedido ya escrito y coordina el pago en el chat con administración. */
import { formatPrice } from "@/lib/money";

export type WhatsappOrder = {
  number: number;
  customerName: string;
  items: { productName: string; variantName: string; quantity: number; unitPriceCents: number }[];
  subtotalCents: number;
  discountCents: number;
  shippingCents: number;
  totalCents: number;
  shippingMethodName?: string | null;
  shippingAddress?: { recipientName: string; phone: string; line1: string; line2?: string; city: string; province: string; reference?: string } | null;
  customerNote?: string | null;
  /** Enlace a la nota de pedido en PDF. wa.me no permite adjuntar archivos. */
  pdfUrl: string;
};

/** Con más líneas el enlace se vuelve demasiado largo para algunos navegadores; el detalle completo está en el panel. */
const MAX_ITEMS = 25;

export function whatsappOrderMessage(o: WhatsappOrder): string {
  const hidden = o.items.length - MAX_ITEMS;
  const a = o.shippingAddress;
  return [
    `Hola, soy ${o.customerName}. Quiero coordinar el pago de mi pedido en A/C Project.`,
    "",
    `*Pedido #${o.number}*`,
    ...o.items.slice(0, MAX_ITEMS).map((i) => {
      const name = i.variantName !== "Estándar" ? `${i.productName} (${i.variantName})` : i.productName;
      return `• ${i.quantity} × ${name}: ${formatPrice(i.unitPriceCents * i.quantity)}`;
    }),
    ...(hidden > 0 ? [`• y ${hidden} ${hidden === 1 ? "producto" : "productos"} más`] : []),
    "",
    `Subtotal: ${formatPrice(o.subtotalCents)}`,
    ...(o.discountCents ? [`Descuento: -${formatPrice(o.discountCents)}`] : []),
    `Envío: ${o.shippingCents ? formatPrice(o.shippingCents) : "Gratis"}`,
    `*Total: ${formatPrice(o.totalCents)}* (IVA incluido)`,
    "",
    `Pedido en PDF: ${o.pdfUrl}`,
    "",
    ...(o.shippingMethodName ? [`Entrega: ${o.shippingMethodName}`] : []),
    ...(a
      ? [
          `${a.recipientName}, ${a.phone}`,
          `${a.line1}${a.line2 ? `, ${a.line2}` : ""}, ${a.city}, ${a.province}`,
          ...(a.reference ? [`Referencia: ${a.reference}`] : []),
        ]
      : []),
    ...(o.customerNote ? [`Nota: ${o.customerNote}`] : []),
  ]
    .join("\n")
    .trim();
}

/** Ruta del PDF. Lleva el id aleatorio del pedido, nunca el número: se abre sin iniciar sesión. */
export function orderPdfPath(orderId: string): string {
  return `/pedido/${orderId}/nota.pdf`;
}

/** Enlace "click to chat": abre la app o WhatsApp Web con el mensaje escrito. `phone` en formato internacional, solo dígitos. */
export function whatsappUrl(phone: string, message: string): string {
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}
