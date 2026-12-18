import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { DataTable, FilterTabs, ListSearch, Pager, param, Td, withParams } from "@/components/panel/data";
import { EmptyState, PageHeader, StatCard } from "@/components/panel/panel-layout";
import { Badge } from "@/components/ui/badge";
import { TICKET_PRIORITIES, TICKET_STATUSES, type TicketPriority, type TicketStatus } from "@/domain/support";
import { formatDateTime } from "@/lib/ecuador";
import { statusInfo, TICKET_PRIORITY, TICKET_STATUS } from "@/lib/labels";
import { getSupportSummary, listTickets } from "@/server/support";
import Loading from "./loading";

export const metadata: Metadata = { title: "Consultas" };

async function Queue({ searchParams }: { searchParams: PageProps<"/soporte">["searchParams"] }) {
  const sp = await searchParams;
  const q = param(sp.q);
  const rawStatus = param(sp.estado) ?? "active";
  const status = rawStatus === "active" || (TICKET_STATUSES as readonly string[]).includes(rawStatus) ? (rawStatus as TicketStatus | "active") : "active";
  const rawPriority = param(sp.prioridad);
  const priority = rawPriority && (TICKET_PRIORITIES as readonly string[]).includes(rawPriority) ? (rawPriority as TicketPriority) : undefined;
  const asignado = param(sp.asignado);
  const page = Number(param(sp.pagina) ?? 1) || 1;
  const [summary, data] = await Promise.all([
    getSupportSummary(),
    listTickets({ status, priority, assignedTo: asignado, q, page }),
  ]);
  const base = { q, estado: status === "active" ? undefined : status, prioridad: priority, asignado };

  return (
    <>
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Esperando al equipo" value={summary.waiting} />
        <StatCard label="Asignadas a mí" value={<Link href="/soporte?asignado=me" className="hover:underline">{summary.mine}</Link>} />
        <StatCard label="Sin asignar" value={<Link href="/soporte?asignado=unassigned" className="hover:underline">{summary.unassigned}</Link>} />
        <StatCard label="Urgentes" value={<Link href="/soporte?prioridad=urgent" className="hover:underline">{summary.urgent}</Link>} />
      </div>
      <ListSearch action="/soporte" placeholder="Nº de consulta, asunto, cliente o correo" defaultValue={q} hidden={{ estado: base.estado, asignado }} />
      <FilterTabs
        tabs={[
          { href: withParams("/soporte", { ...base, estado: undefined }), label: "Activas", active: status === "active" },
          ...TICKET_STATUSES.map((s) => ({
            href: withParams("/soporte", { ...base, estado: s }),
            label: statusInfo(TICKET_STATUS, s).label,
            count: data.countsByStatus[s],
            active: status === s,
          })),
        ]}
      />
      {data.items.length === 0 ? (
        <EmptyState title="No hay consultas con esos filtros. ¡Buen trabajo!" />
      ) : (
        <DataTable caption="Consultas" head={["Consulta", "Cliente", "Estado", "Prioridad", "Asignada", "Último mensaje"]}>
          {data.items.map((t) => {
            const s = statusInfo(TICKET_STATUS, t.status);
            const p = statusInfo(TICKET_PRIORITY, t.priority);
            return (
              <tr key={t.id} className="hover:bg-stone-50">
                <Td>
                  <Link href={`/soporte/tickets/${t.id}`} className="font-medium hover:text-brand hover:underline">
                    #{t.number} {t.subject}
                  </Link>
                  <p className="text-xs text-stone-500">
                    {t.categoryLabel}
                    {t.order && ` · Pedido #${t.order.number}`}
                  </p>
                </Td>
                <Td>
                  <p>{t.customer.name}</p>
                  <p className="text-xs text-stone-500">{t.customer.email}</p>
                </Td>
                <Td>
                  <Badge tone={s.tone}>{s.label}</Badge>
                </Td>
                <Td>
                  <Badge tone={p.tone}>{p.label}</Badge>
                </Td>
                <Td className="text-stone-600">{t.assignee?.name ?? "—"}</Td>
                <Td className="whitespace-nowrap text-stone-600">{formatDateTime(t.lastMessageAt)}</Td>
              </tr>
            );
          })}
        </DataTable>
      )}
      <Pager page={data.page} pageSize={data.pageSize} total={data.total} hrefFor={(n) => withParams("/soporte", { ...base, pagina: n })} />
    </>
  );
}

export default function SupportQueuePage(props: PageProps<"/soporte">) {
  return (
    <>
      <PageHeader title="Consultas de clientes" description="Primero lo que espera respuesta, por prioridad y antigüedad." />
      <Suspense fallback={<Loading />}>
        <Queue searchParams={props.searchParams} />
      </Suspense>
    </>
  );
}
