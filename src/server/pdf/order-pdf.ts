/**
 * Nota de pedido en PDF (A4), con los mismos datos que la que ve el cliente en la web.
 * Usa las fuentes estándar del PDF: no hay que incrustar ni descargar tipografías.
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { PDFDocument, type PDFFont, type PDFPage, rgb, StandardFonts } from "pdf-lib";
import { ORDER_STATUS_LABEL, type OrderStatus } from "@/domain/order-status";
import { formatDateTime } from "@/lib/ecuador";
import { BILLING_DOCUMENT } from "@/lib/labels";
import { formatPrice } from "@/lib/money";

export type OrderPdfData = {
  number: number;
  status: OrderStatus;
  placedAt: Date;
  customerName: string;
  email: string;
  phone?: string | null;
  billing: { documentType: string; documentNumber: string; name: string };
  shippingMethodName?: string | null;
  shippingAddress?: { recipientName: string; phone: string; line1: string; line2?: string; city: string; province: string; reference?: string } | null;
  customerNote?: string | null;
  items: { productName: string; variantName: string; quantity: number; unitPriceCents: number }[];
  subtotalCents: number;
  discountCents: number;
  shippingCents: number;
  taxCents: number;
  totalCents: number;
};

const INK = rgb(0x23 / 255, 0x1f / 255, 0x20 / 255);
const SOFT = rgb(0x57 / 255, 0x50 / 255, 0x4f / 255);
const BRAND = rgb(0x7a / 255, 0x1f / 255, 0x2b / 255);
const LINE = rgb(0xe7 / 255, 0xe2 / 255, 0xdf / 255);

const WIDTH = 595.28;
const HEIGHT = 841.89;
const MARGIN = 48;
const RIGHT = WIDTH - MARGIN;
/** Borde derecho de las columnas de la tabla. */
const COL = { qty: 372, price: 462, total: RIGHT };
const BOTTOM = 90;

export async function renderOrderPdf(order: OrderPdfData): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(`Pedido ${order.number} - A/C Project`);
  doc.setLanguage("es-EC");
  const [regular, bold, display, logo] = await Promise.all([
    doc.embedFont(StandardFonts.Helvetica),
    doc.embedFont(StandardFonts.HelveticaBold),
    doc.embedFont(StandardFonts.TimesRomanBold),
    readFile(path.join(process.cwd(), "src/server/pdf/logo.png")).then((png) => doc.embedPng(png)),
  ]);

  const charset = new Set(regular.getCharacterSet());
  /** Las fuentes estándar solo cubren caracteres latinos: el resto (emojis…) se sustituye para no fallar. */
  const clean = (text: string) =>
    Array.from(text.normalize("NFC").replace(/\s/g, " "), (c) => (charset.has(c.codePointAt(0)!) ? c : "?")).join("");

  let page: PDFPage = doc.addPage([WIDTH, HEIGHT]);
  let y = HEIGHT - MARGIN;

  type Style = { font?: PDFFont; size?: number; color?: typeof INK; align?: "left" | "right" };
  const text = (value: string, x: number, atY: number, { font = regular, size = 10, color = INK, align = "left" }: Style = {}) => {
    const t = clean(value);
    page.drawText(t, { x: align === "right" ? x - font.widthOfTextAtSize(t, size) : x, y: atY, font, size, color });
  };
  const wrap = (value: string, width: number, font = regular, size = 10): string[] => {
    const lines: string[] = [];
    let line = "";
    for (let word of clean(value).split(" ").filter(Boolean)) {
      if (line && font.widthOfTextAtSize(`${line} ${word}`, size) > width) {
        lines.push(line);
        line = "";
      }
      // Una palabra más ancha que la columna (p. ej. un correo largo) se parte.
      while (font.widthOfTextAtSize(word, size) > width) {
        let n = word.length - 1;
        while (n > 1 && font.widthOfTextAtSize(word.slice(0, n), size) > width) n--;
        lines.push(word.slice(0, n));
        word = word.slice(n);
      }
      line = line ? `${line} ${word}` : word;
    }
    if (line) lines.push(line);
    return lines;
  };
  const rule = (atY: number, from = MARGIN, color = LINE, thickness = 0.8) =>
    page.drawLine({ start: { x: from, y: atY }, end: { x: RIGHT, y: atY }, color, thickness });
  const tableHead = () => {
    const style = { size: 9, color: SOFT };
    text("Producto", MARGIN, y, style);
    text("Cant.", COL.qty, y, { ...style, align: "right" });
    text("Precio", COL.price, y, { ...style, align: "right" });
    text("Importe", COL.total, y, { ...style, align: "right" });
    rule(y - 8);
    y -= 26;
  };
  /** Pasa de página si no caben `height` puntos. */
  const ensure = (height: number, withHead = false) => {
    if (y - height >= BOTTOM) return;
    page = doc.addPage([WIDTH, HEIGHT]);
    y = HEIGHT - MARGIN - 10;
    if (withHead) tableHead();
  };

  // Cabecera
  page.drawImage(logo, { x: MARGIN, y: y - 56, width: 56, height: 56 });
  text("A/C Project", MARGIN + 68, y - 28, { font: display, size: 22 });
  text("Ecuador", MARGIN + 68, y - 44, { color: SOFT });
  text("Nota de pedido", RIGHT, y - 18, { font: display, size: 18, align: "right" });
  text(`N.º ${order.number}`, RIGHT, y - 34, { font: bold, size: 11, align: "right" });
  text(`${formatDateTime(order.placedAt)} · ${ORDER_STATUS_LABEL[order.status]}`, RIGHT, y - 49, { size: 9, color: SOFT, align: "right" });
  y -= 72;
  rule(y, MARGIN, BRAND, 1.6);
  y -= 26;

  // Cliente y entrega, en dos columnas
  const { billing, shippingAddress: a } = order;
  const documentLabel = BILLING_DOCUMENT[billing.documentType];
  const isFinal = billing.documentType === "consumidor_final";
  const columns: [string, (string | null | undefined)[]][] = [
    ["Cliente", [order.customerName, !isFinal && billing.name !== order.customerName ? billing.name : null, isFinal ? documentLabel : `${documentLabel}: ${billing.documentNumber}`, order.email, order.phone]],
    [
      "Entrega",
      [order.shippingMethodName, ...(a ? [`${a.recipientName}, ${a.phone}`, a.line2 ? `${a.line1}, ${a.line2}` : a.line1, `${a.city}, ${a.province}`, a.reference && `Ref.: ${a.reference}`] : [])],
    ],
  ];
  const columnWidth = (RIGHT - MARGIN - 30) / 2;
  const heights = columns.map(([title, values], i) => {
    const x = MARGIN + i * (columnWidth + 30);
    text(title, x, y, { font: bold, size: 11 });
    const lines = values.filter((v): v is string => !!v).flatMap((v) => wrap(v, columnWidth));
    lines.forEach((l, n) => text(l, x, y - 17 - n * 14, { color: n === 0 ? INK : SOFT }));
    return 17 + lines.length * 14;
  });
  y -= Math.max(...heights) + 22;

  // Productos
  tableHead();
  for (const item of order.items) {
    const name = item.variantName !== "Estándar" ? `${item.productName} (${item.variantName})` : item.productName;
    const lines = wrap(name, COL.qty - MARGIN - 40);
    ensure(lines.length * 13 + 12, true);
    lines.forEach((l, n) => text(l, MARGIN, y - n * 13));
    text(String(item.quantity), COL.qty, y, { align: "right" });
    text(formatPrice(item.unitPriceCents), COL.price, y, { align: "right" });
    text(formatPrice(item.unitPriceCents * item.quantity), COL.total, y, { font: bold, align: "right" });
    y -= (lines.length - 1) * 13 + 10;
    rule(y);
    y -= 17;
  }

  // Totales
  ensure(110);
  const totals: [string, string][] = [
    ["Subtotal", formatPrice(order.subtotalCents)],
    ...(order.discountCents ? [["Descuento", `-${formatPrice(order.discountCents)}`] as [string, string]] : []),
    ["Envío", order.shippingCents ? formatPrice(order.shippingCents) : "Gratis"],
    ["IVA incluido", formatPrice(order.taxCents)],
  ];
  for (const [label, value] of totals) {
    text(label, 350, y, { color: SOFT });
    text(value, RIGHT, y, { align: "right" });
    y -= 16;
  }
  rule(y + 6, 350);
  y -= 12;
  text("Total", 350, y, { font: bold, size: 14 });
  text(formatPrice(order.totalCents), RIGHT, y, { font: bold, size: 14, color: BRAND, align: "right" });
  y -= 34;

  if (order.customerNote) {
    const lines = wrap(`Nota: ${order.customerNote}`, RIGHT - MARGIN);
    ensure(lines.length * 14);
    lines.forEach((l, n) => text(l, MARGIN, y - n * 14, { color: SOFT }));
  }

  // Pie en todas las páginas
  const pages = doc.getPages();
  pages.forEach((p, i) => {
    page = p;
    rule(62);
    text("El pago se coordina por WhatsApp. Este documento resume el pedido; no es una factura electrónica del SRI.", MARGIN, 46, { size: 8, color: SOFT });
    if (pages.length > 1) text(`Página ${i + 1} de ${pages.length}`, RIGHT, 46, { size: 8, color: SOFT, align: "right" });
  });

  return doc.save();
}
