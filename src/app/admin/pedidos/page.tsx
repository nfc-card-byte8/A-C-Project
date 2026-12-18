import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { DataTable, FilterTabs, ListSearch, Pager, param, Td, withParams } from "@/components/panel/data";
import { EmptyState, PageHeader } from "@/components/panel/panel-layout";
import { Badge } from "@/components/ui/badge";
import { ORDER_STATUSES, type OrderStatus } from "@/domain/order-status";
import { formatDateTime } from "@/lib/ecuador";
import { ORDER_STATUS, PAYMENT_STATUS, statusInfo } from "@/lib/labels";
import { formatPrice } from "@/lib/money";
import { listOrders } from "@/server/admin/orders";
import Loading from "../loading";

export const metadata: Metadata = { title: "Pedidos" };

async function Orders({ searchParams }: { searchParams: PageProps<"/admin/pedidos">["searchParams"] }) {
  const sp = await searchParams;
  const q = param(sp.q);
  const raw = param(sp.estado);
  const estado = raw && (ORDER_STATUSES as readonly string[]).includes(raw) ? (raw as OrderStatus) : undefined;
  const page = Number(param(sp.pagina) ?? 1) || 1;
  const data = await listOrders({ q, status: estado, page });

  return (
    <>
      <ListSearch action="/admin/pedidos" placeholder="Nº de pedido, correo, nombre, cédula o teléfono" defaultValue={q} hidden={{ estado }} />
      <FilterTabs
        tabs={[
          { href: withParams("/admin/pedidos", { q }), label: "Todos", active: !estado },
          ...ORDER_STATUSES.map((s) => ({
            href: withParams("/admin/pedidos", { q, estado: s }),
            label: statusInfo(ORDER_STATUS, s).label,
            count: data.countsByStatus[s],
            active: estado === s,
          })),
        ]}
      />
      {data.items.length === 0 ? (
        <EmptyState title="No hay pedidos con esos filtros." />
      ) : (
        <DataTable caption="Pedidos" head={["Pedido", "Cliente", "Estado", "Pago", "Total", "Fecha"]}>
          {data.items.map((o) => {
            const s = statusInfo(ORDER_STATUS, o.status);
            const p = statusInfo(PAYMENT_STATUS, o.paymentStatus);
            return (
              <tr key={o.id} className="hover:bg-stone-50">
                <Td>
                  <Link href={`/admin/pedidos/${o.id}`} className="font-semibold hover:text-brand hover:underline">
                    #{o.number}
                  </Link>
                  <p className="text-xs text-stone-500">{o.itemCount} art.</p>
                </Td>
                <Td>
                  <p className="font-medium">{o.customerName}</p>
                  <p className="text-xs text-stone-500">{o.city}</p>
                </Td>
                <Td>
                  <Badge tone={s.tone}>{s.label}</Badge>
                </Td>
                <Td>
                  <Badge tone={p.tone}>{p.label}</Badge>
                  {o.paymentMethodLabel && <p className="mt-0.5 text-xs text-stone-500">{o.paymentMethodLabel}</p>}
                </Td>
                <Td className="font-medium tabular-nums">{formatPrice(o.totalCents)}</Td>
                <Td className="whitespace-nowrap text-stone-600">{formatDateTime(o.placedAt)}</Td>
              </tr>
            );
          })}
        </DataTable>
      )}
      <Pager page={data.page} pageSize={data.pageSize} total={data.total} hrefFor={(n) => withParams("/admin/pedidos", { q, estado, pagina: n })} />
    </>
  );
}

export default function AdminOrdersPage(props: PageProps<"/admin/pedidos">) {
  return (
    <>
      <PageHeader title="Pedidos" />
      <Suspense fallback={<Loading />}>
        <Orders searchParams={props.searchParams} />
      </Suspense>
    </>
  );
}
