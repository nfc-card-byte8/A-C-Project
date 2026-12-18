import { type NextRequest, NextResponse } from "next/server";
import { env } from "@/lib/env";
import { expireUnpaidOrders } from "@/server/orders";

/** Tarea programada (Vercel Cron, cada 15 min): cancela pedidos impagos fuera de plazo y libera stock. */
export async function GET(request: NextRequest) {
  if (!env.CRON_SECRET || request.headers.get("authorization") !== `Bearer ${env.CRON_SECRET}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const cancelled = await expireUnpaidOrders();
  return NextResponse.json({ cancelled });
}
