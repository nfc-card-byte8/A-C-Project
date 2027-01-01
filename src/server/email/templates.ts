/**
 * Plantillas de email en HTML simple con estilos en línea (lo que mejor soportan Gmail y Outlook).
 * Sin dependencias, para poder probarlas sin servidor.
 */
import { formatPrice } from "@/lib/money";

export type EmailContent = { subject: string; html: string; text: string };

const BRAND = "#7a1f2b";

export function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function layout(title: string, bodyHtml: string): string {
  return `<!doctype html><html lang="es"><body style="margin:0;background:#f6f3f2;font-family:Arial,Helvetica,sans-serif;color:#222">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fff;border-radius:12px;overflow:hidden">
<tr><td style="background:${BRAND};color:#fff;padding:20px 24px;font-size:20px;font-weight:bold">A/C Project</td></tr>
<tr><td style="padding:24px"><h1 style="margin:0 0 16px;font-size:20px">${escapeHtml(title)}</h1>${bodyHtml}</td></tr>
<tr><td style="padding:16px 24px;font-size:12px;color:#777;border-top:1px solid #eee">Recibes este correo por tu cuenta en A/C Project. Si no fuiste tú, ignóralo.</td></tr>
</table></td></tr></table></body></html>`;
}

function button(url: string, label: string): string {
  return `<p style="margin:24px 0"><a href="${escapeHtml(url)}" style="background:${BRAND};color:#fff;text-decoration:none;padding:12px 20px;border-radius:999px;display:inline-block">${escapeHtml(label)}</a></p>`;
}

const p = (text: string) => `<p style="margin:0 0 12px;line-height:1.5">${escapeHtml(text)}</p>`;

export function verifyEmail(input: { name: string; url: string }): EmailContent {
  return {
    subject: "Confirma tu correo en A/C Project",
    html: layout(`Hola, ${input.name}`, p("Gracias por registrarte. Confirma tu correo para activar tu cuenta y poder comprar.") + button(input.url, "Confirmar correo") + p("El enlace caduca en 24 horas.")),
    text: `Hola, ${input.name}. Confirma tu correo para activar tu cuenta: ${input.url}`,
  };
}

export function resetPassword(input: { name: string; url: string }): EmailContent {
  return {
    subject: "Restablece tu contraseña",
    html: layout(`Hola, ${input.name}`, p("Pediste cambiar tu contraseña. Usa este enlace en la próxima hora.") + button(input.url, "Elegir contraseña nueva") + p("Si no lo pediste, no hagas nada: tu contraseña sigue igual.")),
    text: `Restablece tu contraseña (válido 1 hora): ${input.url}`,
  };
}

export type OrderEmailData = {
  number: number;
  customerName: string;
  url: string;
  items: { name: string; quantity: number; unitPriceCents: number }[];
  subtotalCents: number;
  shippingCents: number;
  discountCents: number;
  taxCents: number;
  totalCents: number;
  paymentMethodLabel: string;
  paymentInstructions?: string[];
  /** Enlace para enviar el pedido por WhatsApp y coordinar el pago. */
  whatsappUrl?: string;
};

function orderTable(o: OrderEmailData): string {
  const rows = o.items
    .map((i) => `<tr><td style="padding:6px 0">${escapeHtml(i.name)} × ${i.quantity}</td><td align="right">${formatPrice(i.unitPriceCents * i.quantity)}</td></tr>`)
    .join("");
  const line = (label: string, cents: number, bold = false) =>
    `<tr><td style="padding:4px 0;${bold ? "font-weight:bold" : "color:#555"}">${label}</td><td align="right" style="${bold ? "font-weight:bold" : ""}">${formatPrice(cents)}</td></tr>`;
  return `<table role="presentation" width="100%" style="border-collapse:collapse;margin:16px 0;font-size:14px">${rows}
<tr><td colspan="2" style="border-top:1px solid #eee"></td></tr>
${line("Subtotal", o.subtotalCents)}${o.discountCents ? line("Descuento", -o.discountCents) : ""}${line("Envío", o.shippingCents)}${line("IVA 15 % incluido", o.taxCents)}${line("Total", o.totalCents, true)}</table>`;
}

export function orderConfirmation(o: OrderEmailData): EmailContent {
  const instructions = o.paymentInstructions?.length
    ? p("Para completar tu compra, realiza el pago con estos datos e indica el número de pedido:") +
      `<p style="margin:0 0 12px;padding:12px;background:#f6f3f2;border-radius:8px;line-height:1.6">${o.paymentInstructions.map(escapeHtml).join("<br>")}</p>`
    : "";
  const whatsapp = o.whatsappUrl
    ? p("Si aún no lo hiciste, envíanos tu pedido por WhatsApp para coordinar el pago.") + button(o.whatsappUrl, "Enviar pedido por WhatsApp")
    : "";
  return {
    subject: `Pedido #${o.number} recibido`,
    html: layout(`¡Gracias, ${o.customerName}!`, p(`Recibimos tu pedido #${o.number}. Forma de pago: ${o.paymentMethodLabel}.`) + instructions + whatsapp + orderTable(o) + button(o.url, "Ver mi pedido")),
    text: `Recibimos tu pedido #${o.number}. Total ${formatPrice(o.totalCents)}. ${o.paymentInstructions?.join(" / ") ?? ""}${o.whatsappUrl ? `Coordina el pago por WhatsApp: ${o.whatsappUrl}` : ""} Detalle: ${o.url}`,
  };
}

export function orderStatusChanged(input: { number: number; customerName: string; statusLabel: string; url: string; note?: string; trackingNumber?: string }): EmailContent {
  const extra = (input.trackingNumber ? p(`Número de guía: ${input.trackingNumber}`) : "") + (input.note ? p(input.note) : "");
  return {
    subject: `Tu pedido #${input.number}: ${input.statusLabel.toLowerCase()}`,
    html: layout(`Hola, ${input.customerName}`, p(`Tu pedido #${input.number} ahora está: ${input.statusLabel}.`) + extra + button(input.url, "Ver mi pedido")),
    text: `Tu pedido #${input.number} ahora está: ${input.statusLabel}. ${input.url}`,
  };
}

export function ticketReply(input: { number: number; customerName: string; subject: string; message: string; url: string }): EmailContent {
  return {
    subject: `Respuesta a tu consulta #${input.number}: ${input.subject}`,
    html: layout(`Hola, ${input.customerName}`, p("Nuestro equipo de soporte respondió a tu consulta:") + `<blockquote style="margin:0 0 12px;padding:12px;border-left:3px solid ${BRAND};background:#faf7f6;white-space:pre-wrap">${escapeHtml(input.message)}</blockquote>` + button(input.url, "Responder")),
    text: `Soporte respondió a tu consulta #${input.number}: ${input.message}\n\n${input.url}`,
  };
}

export function staffNotice(input: { title: string; lines: string[]; url: string }): EmailContent {
  return {
    subject: `[Tienda] ${input.title}`,
    html: layout(input.title, input.lines.map(p).join("") + button(input.url, "Abrir en el panel")),
    text: `${input.title}\n${input.lines.join("\n")}\n${input.url}`,
  };
}
