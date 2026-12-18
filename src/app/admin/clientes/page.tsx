import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { DataTable, FilterTabs, ListSearch, Pager, param, Td, withParams } from "@/components/panel/data";
import { EmptyState, PageHeader } from "@/components/panel/panel-layout";
import { Badge } from "@/components/ui/badge";
import { isRole } from "@/domain/permissions";
import { formatDate } from "@/lib/ecuador";
import { ROLE } from "@/lib/labels";
import { formatPrice } from "@/lib/money";
import { listCustomers } from "@/server/admin/customers";
import Loading from "../loading";

export const metadata: Metadata = { title: "Clientes" };

async function Customers({ searchParams }: { searchParams: PageProps<"/admin/clientes">["searchParams"] }) {
  const sp = await searchParams;
  const q = param(sp.q);
  const rol = param(sp.rol);
  const page = Number(param(sp.pagina) ?? 1) || 1;
  const data = await listCustomers({ q, role: isRole(rol) ? rol : undefined, banned: param(sp.suspendidos) === "1" ? true : undefined, page });

  return (
    <>
      <ListSearch action="/admin/clientes" placeholder="Nombre, correo, teléfono o cédula" defaultValue={q} hidden={{ rol }} />
      <FilterTabs
        tabs={[
          { href: withParams("/admin/clientes", { q }), label: "Todos", active: !rol && !sp.suspendidos },
          ...Object.entries(ROLE).map(([k, v]) => ({ href: withParams("/admin/clientes", { q, rol: k }), label: v, active: rol === k })),
          { href: withParams("/admin/clientes", { q, suspendidos: "1" }), label: "Suspendidos", active: sp.suspendidos === "1" },
        ]}
      />
      {data.items.length === 0 ? (
        <EmptyState title="No hay personas con esos filtros." />
      ) : (
        <DataTable caption="Clientes" head={["Persona", "Rol", "Pedidos", "Gastado", "Alta"]}>
          {data.items.map((u) => (
            <tr key={u.id} className="hover:bg-stone-50">
              <Td>
                <Link href={`/admin/clientes/${u.id}`} className="font-medium hover:text-brand hover:underline">
                  {u.name}
                </Link>
                <p className="text-xs text-stone-500">
                  {u.email}
                  {!u.emailVerified && " · sin confirmar"}
                </p>
              </Td>
              <Td>
                <span className="flex flex-wrap gap-1">
                  <Badge tone={u.role === "customer" ? "neutral" : "brand"}>{ROLE[u.role ?? "customer"] ?? u.role}</Badge>
                  {u.banned && <Badge tone="danger">Suspendido</Badge>}
                </span>
              </Td>
              <Td className="tabular-nums">{u.orderCount}</Td>
              <Td className="tabular-nums">{formatPrice(u.spentCents ?? 0)}</Td>
              <Td className="whitespace-nowrap text-stone-600">{formatDate(u.createdAt)}</Td>
            </tr>
          ))}
        </DataTable>
      )}
      <Pager page={data.page} pageSize={data.pageSize} total={data.total} hrefFor={(n) => withParams("/admin/clientes", { q, rol, pagina: n })} />
    </>
  );
}

export default function CustomersPage(props: PageProps<"/admin/clientes">) {
  return (
    <>
      <PageHeader title="Clientes y equipo" />
      <Suspense fallback={<Loading />}>
        <Customers searchParams={props.searchParams} />
      </Suspense>
    </>
  );
}
