import type { NextRequest } from "next/server";
import { getOrderForPdf } from "@/server/orders";
import { renderOrderPdf } from "@/server/pdf/order-pdf";

/**
 * Nota de pedido en PDF. Se abre sin iniciar sesión, porque el enlace viaja en el chat de WhatsApp:
 * la protección es el id del pedido (UUID aleatorio, no el número visible). No usar el número aquí.
 */
export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const headers = { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow", "Referrer-Policy": "no-referrer" };
  const order = await getOrderForPdf((await params).id);
  if (!order) return new Response("No encontramos este pedido.", { status: 404, headers: { ...headers, "Content-Type": "text/plain; charset=utf-8" } });
  const pdf = await renderOrderPdf(order);
  return new Response(new Uint8Array(pdf), {
    headers: { ...headers, "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="Pedido-${order.number}-AC-Project.pdf"` },
  });
}
