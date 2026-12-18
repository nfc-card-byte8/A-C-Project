import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { FilterTabs, param, withParams } from "@/components/panel/data";
import { PageHeader, StatCard } from "@/components/panel/panel-layout";
import { cardClass, focusRing } from "@/components/ui/styles";
import { cn } from "@/lib/cn";
import { ORDER_STATUS, PAYMENT_METHOD, statusInfo } from "@/lib/labels";
import { formatPrice } from "@/lib/money";
import { getDashboardStats, lastDays } from "@/server/admin/metrics";
import Loading from "./loading";

export const metadata: Metadata = { title: "Resumen" };

const RANGES = [
  { value: "7", label: "7 días" },
  { value: "30", label: "30 días" },
  { value: "90", label: "90 días" },
];

function Change({ pct }: { pct: number | null }) {
  if (pct === null || !Number.isFinite(pct)) return <span>sin datos del periodo anterior</span>;
  const up = pct >= 0;
  return (
    <span className={up ? "text-green-800" : "text-red-700"}>
      {up ? "▲" : "▼"} {Math.abs(Math.round(pct))} % frente al periodo anterior
    </span>
  );
}

async function Dashboard({ searchParams }: { searchParams: PageProps<"/admin">["searchParams"] }) {
  const days = param((await searchParams).dias) ?? "30";
  await connection(); // el rango depende de la hora actual: siempre en tiempo de petición

  const stats = await getDashboardStats(lastDays(Number(days) || 30));
  const s = stats.sales;
  const maxDay = Math.max(1, ...stats.revenueByDay.map((d) => d.revenueCents));
  const todo = [
    { n: stats.todo.transfersToConfirm, label: "transferencias por confirmar", href: "/admin/pedidos?estado=pending_payment" },
    { n: stats.todo.ordersToShip, label: "pedidos por preparar o enviar", href: "/admin/pedidos?estado=preparing" },
    { n: stats.todo.ticketsWaiting, label: "consultas esperando respuesta", href: "/soporte" },
    { n: stats.todo.rejectedPayments, label: "pagos rechazados", href: "/admin/pedidos?estado=pending_payment" },
  ].filter((t) => t.n > 0);

  return (
    <div className="space-y-6">
      <FilterTabs tabs={RANGES.map((r) => ({ href: withParams("/admin", { dias: r.value }), label: r.label, active: r.value === days }))} />

      {todo.length > 0 && (
        <section aria-labelledby="pendientes" className="rounded-2xl bg-amber-50 p-4">
          <h2 id="pendientes" className="mb-2 text-sm font-semibold text-amber-900">
            Pendiente ahora
          </h2>
          <ul className="flex flex-wrap gap-2">
            {todo.map((t) => (
              <li key={t.label}>
                <Link href={t.href} className={cn("inline-flex min-h-10 items-center rounded-full bg-white px-3 text-sm ring-1 ring-amber-200 hover:ring-amber-400", focusRing)}>
                  <strong className="mr-1">{t.n}</strong> {t.label}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Ventas" value={formatPrice(s.revenueCents)} hint={<Change pct={s.revenueChangePct} />} />
        <StatCard label="Pedidos pagados" value={s.orders} hint={<Change pct={s.ordersChangePct} />} />
        <StatCard label="Ticket medio" value={formatPrice(s.averageOrderCents)} hint={`${s.units} unidades vendidas`} />
        <StatCard label="Clientes nuevos" value={s.newCustomers} hint={<Change pct={s.newCustomersChangePct} />} />
      </div>

      <section aria-labelledby="ventas-dia" className={cn(cardClass, "p-5")}>
        <h2 id="ventas-dia" className="mb-4 font-semibold">
          Ventas por día
        </h2>
        {stats.revenueByDay.length === 0 ? (
          <p className="text-sm text-stone-600">Todavía no hay ventas pagadas en este periodo.</p>
        ) : (
          <>
            <div className="flex h-40 items-end gap-1" aria-hidden>
              {stats.revenueByDay.map((d) => (
                <div
                  key={d.day}
                  title={`${d.day}: ${formatPrice(d.revenueCents)} (${d.orders} pedidos)`}
                  className="min-w-1 flex-1 rounded-t bg-brand/80 hover:bg-brand"
                  style={{ height: `${Math.max(4, (d.revenueCents / maxDay) * 100)}%` }}
                />
              ))}
            </div>
            <table className="sr-only">
              <caption>Ventas por día</caption>
              <tbody>
                {stats.revenueByDay.map((d) => (
                  <tr key={d.day}>
                    <th scope="row">{d.day}</th>
                    <td>{formatPrice(d.revenueCents)}</td>
                    <td>{d.orders} pedidos</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-2 text-xs text-stone-500">IVA incluido en las ventas: {formatPrice(s.taxCents)}</p>
          </>
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section aria-labelledby="top" className={cn(cardClass, "p-5")}>
          <h2 id="top" className="mb-3 font-semibold">
            Más vendidos
          </h2>
          {stats.topProducts.length === 0 ? (
            <p className="text-sm text-stone-600">Sin ventas todavía.</p>
          ) : (
            <ol className="space-y-2 text-sm">
              {stats.topProducts.map((p, i) => (
                <li key={`${p.productId}-${i}`} className="flex justify-between gap-3">
                  <span className="min-w-0 truncate">
                    {i + 1}. {p.productId ? <Link href={`/admin/productos/${p.productId}`} className="hover:underline">{p.name}</Link> : p.name}
                  </span>
                  <span className="shrink-0 text-stone-600">
                    {p.units} ud · {formatPrice(p.revenueCents)}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </section>

        <section aria-labelledby="stock" className={cn(cardClass, "p-5")}>
          <h2 id="stock" className="mb-3 font-semibold">
            Poco stock
          </h2>
          {stats.lowStock.length === 0 ? (
            <p className="text-sm text-stone-600">Todo con stock suficiente.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {stats.lowStock.map((v) => (
                <li key={v.variantId} className="flex justify-between gap-3">
                  <Link href={`/admin/productos/${v.productId}`} className="min-w-0 truncate hover:underline">
                    {v.name}
                    {v.variantName !== "Estándar" && ` · ${v.variantName}`}
                  </Link>
                  <span className={cn("shrink-0 font-medium", v.stock === 0 ? "text-red-700" : "text-amber-800")}>
                    {v.stock === 0 ? "Agotado" : `${v.stock} ud`}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="estados" className={cn(cardClass, "p-5")}>
          <h2 id="estados" className="mb-3 font-semibold">
            Pedidos por estado
          </h2>
          <ul className="space-y-2 text-sm">
            {Object.entries(stats.ordersByStatus).map(([status, n]) => (
              <li key={status} className="flex justify-between">
                <Link href={`/admin/pedidos?estado=${status}`} className="hover:underline">
                  {statusInfo(ORDER_STATUS, status).label}
                </Link>
                <span className="font-medium">{n}</span>
              </li>
            ))}
            {Object.keys(stats.ordersByStatus).length === 0 && <li className="text-stone-600">Sin pedidos en este periodo.</li>}
          </ul>
        </section>

        <section aria-labelledby="pagos-prov" className={cn(cardClass, "p-5")}>
          <h2 id="pagos-prov" className="mb-3 font-semibold">
            Formas de pago y provincias
          </h2>
          <ul className="space-y-2 text-sm">
            {stats.paymentMix.map((p) => (
              <li key={p.provider} className="flex justify-between gap-3">
                <span>{PAYMENT_METHOD[p.provider] ?? p.provider}</span>
                <span className="text-stone-600">
                  {p.n} · {formatPrice(p.amountCents)}
                </span>
              </li>
            ))}
          </ul>
          <ul className="mt-4 space-y-2 border-t border-stone-100 pt-4 text-sm">
            {stats.revenueByProvince.slice(0, 8).map((p) => (
              <li key={p.province} className="flex justify-between gap-3">
                <span>{p.province}</span>
                <span className="text-stone-600">
                  {p.orders} · {formatPrice(p.revenueCents)}
                </span>
              </li>
            ))}
            {stats.paymentMix.length === 0 && stats.revenueByProvince.length === 0 && <li className="text-stone-600">Sin pagos en este periodo.</li>}
          </ul>
        </section>
      </div>
    </div>
  );
}

export default function AdminHome(props: PageProps<"/admin">) {
  return (
    <>
      <PageHeader title="Resumen de la tienda" description="Ventas, pedidos y avisos del periodo elegido." />
      <Suspense fallback={<Loading />}>
        <Dashboard searchParams={props.searchParams} />
      </Suspense>
    </>
  );
}
