import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PageHeader } from "@/components/panel/panel-layout";
import { TicketSettingsForm } from "@/components/support/ticket-settings-form";
import { TicketReplyForm, TicketThread } from "@/components/support/ticket-thread";
import { Badge } from "@/components/ui/badge";
import { cardClass } from "@/components/ui/styles";
import { cn } from "@/lib/cn";
import { formatDate, formatDateTime } from "@/lib/ecuador";
import { ORDER_STATUS, statusInfo, TICKET_PRIORITY, TICKET_STATUS } from "@/lib/labels";
import { formatPrice } from "@/lib/money";
import { listStaff } from "@/server/admin/customers";
import { getTicket } from "@/server/support";
import Loading from "../../loading";
import { staffReplyAction, ticketSettingsAction } from "../../actions";

export const metadata: Metadata = { title: "Consulta" };

async function Ticket({ params }: { params: PageProps<"/soporte/tickets/[id]">["params"] }) {
  const { id } = await params;
  const [ticket, staff] = await Promise.all([getTicket(id), listStaff()]);
  if (!ticket) notFound();
  const s = statusInfo(TICKET_STATUS, ticket.status);
  const p = statusInfo(TICKET_PRIORITY, ticket.priority);

  return (
    <>
      <PageHeader
        title={`#${ticket.number} ${ticket.subject}`}
        description={
          <span className="flex flex-wrap items-center gap-2">
            {ticket.categoryLabel} · abierta el {formatDateTime(ticket.createdAt)}
            <Badge tone={s.tone}>{s.label}</Badge>
            <Badge tone={p.tone}>{p.label}</Badge>
          </span>
        }
      />
      <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
        <div className={cn(cardClass, "space-y-6 p-4 sm:p-6")}>
          <TicketThread
            viewer="staff"
            messages={ticket.messages.map((m) => ({
              id: m.id,
              body: m.body,
              createdAt: m.createdAt,
              authorName: m.author?.name ?? null,
              // Del equipo es todo lo que no escribió el propio cliente (los mensajes del sistema no tienen autor).
              fromStaff: m.authorId !== ticket.userId,
              isInternal: m.isInternal,
            }))}
          />
          <div className="border-t border-stone-200 pt-4">
            <TicketReplyForm action={staffReplyAction} ticketId={ticket.id} allowInternal />
          </div>
        </div>
        <div className="space-y-4">
          <section aria-labelledby="gestion" className={cn(cardClass, "p-5")}>
            <h2 id="gestion" className="mb-3 font-semibold">
              Gestión
            </h2>
            <TicketSettingsForm
              key={`${ticket.status}-${ticket.priority}-${ticket.assignedTo}`}
              action={ticketSettingsAction}
              ticketId={ticket.id}
              status={ticket.status}
              priority={ticket.priority}
              assignedTo={ticket.assignedTo ?? ""}
              staff={staff.map((u) => ({ id: u.id, name: u.name }))}
            />
          </section>
          <section aria-labelledby="cliente" className={cn(cardClass, "p-5 text-sm")}>
            <h2 id="cliente" className="mb-2 font-semibold">
              Cliente
            </h2>
            <p className="font-medium">
              <Link href={`/admin/clientes/${ticket.user.id}`} className="hover:underline">
                {ticket.user.name}
              </Link>
            </p>
            <p className="text-stone-600">{ticket.user.email}</p>
            {ticket.user.phone && <p className="text-stone-600">{ticket.user.phone}</p>}
            <p className="text-xs text-stone-500">Cliente desde {formatDate(ticket.user.createdAt)}</p>
            {ticket.recentOrders.length > 0 && (
              <>
                <h3 className="mb-1 mt-4 font-medium">Últimos pedidos</h3>
                <ul className="space-y-1">
                  {ticket.recentOrders.map((o) => (
                    <li key={o.id} className={cn(o.id === ticket.order?.id && "font-semibold")}>
                      <Link href={`/admin/pedidos/${o.id}`} className="hover:underline">
                        #{o.number}
                      </Link>{" "}
                      · {statusInfo(ORDER_STATUS, o.status).label} · {formatPrice(o.totalCents)}
                    </li>
                  ))}
                </ul>
              </>
            )}
            {ticket.otherTickets.length > 0 && (
              <>
                <h3 className="mb-1 mt-4 font-medium">Otras consultas</h3>
                <ul className="space-y-1">
                  {ticket.otherTickets.map((t) => (
                    <li key={t.id}>
                      <Link href={`/soporte/tickets/${t.id}`} className="hover:underline">
                        #{t.number} {t.subject}
                      </Link>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>
        </div>
      </div>
    </>
  );
}

export default function TicketPage(props: PageProps<"/soporte/tickets/[id]">) {
  return (
    <Suspense fallback={<Loading />}>
      <Ticket params={props.params} />
    </Suspense>
  );
}
