import { type NextRequest, NextResponse } from "next/server";
import { handlePayphoneReturn } from "@/server/payments/service";

/**
 * Payphone redirige aquí al cliente tras pagar: ?id=<transacción>&clientTransactionId=<nuestro id>.
 * Confirmamos el pago y llevamos al cliente al detalle de su pedido con el resultado.
 */
export async function GET(request: NextRequest) {
  const id = Number(request.nextUrl.searchParams.get("id"));
  const clientTransactionId = request.nextUrl.searchParams.get("clientTransactionId") ?? "";
  const result = await handlePayphoneReturn(id, clientTransactionId).catch((error) => {
    console.error("[payphone] error confirmando el pago:", error);
    return { status: "unknown" as const };
  });
  const target =
    result.status === "unknown"
      ? new URL("/cuenta/pedidos?pago=desconocido", request.url)
      : new URL(`/cuenta/pedidos/${result.orderNumber}?pago=${result.status === "approved" ? "aprobado" : "rechazado"}`, request.url);
  return NextResponse.redirect(target, 303);
}
