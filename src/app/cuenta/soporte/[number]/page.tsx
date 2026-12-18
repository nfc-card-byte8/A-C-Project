import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { SubmitButton } from "@/components/forms/fields";
import { PageHeader } from "@/components/panel/panel-layout";
import { TicketReplyForm, TicketThread } from "@/components/support/ticket-thread";
import { Badge } from "@/components/ui/badge";
import { cardClass } from "@/components/ui/styles";
import { cn } from "@/lib/cn";
import { statusInfo, TICKET_STATUS } from "@/lib/labels";
import { getMyTicket } from "@/server/support";
import Loading from "../../loading";
import { closeMyTicketAction, replyMyTicketAction } from "../../actions";

export async function generateMetadata(props: PageProps<"/cuenta/soporte/[number]">): Promise<Metadata> {
  const { number } = await props.params;
  return { title: `Consulta #${number}` };
}

async function Ticket({ params, searchParams }: PageProps<"/cuenta/soporte/[number]">) {
  const [{ number }, query] = await Promise.all([params, searchParams]);
  const ticket = await getMyTicket(Number(number));
  if (!ticket) notFound();
  const s = statusInfo(TICKET_STATUS, ticket.status);

  return (
    <>
      <PageHeader
        title={ticket.subject}
        description={
          <span className="flex flex-wrap items-center gap-2">
            #{ticket.number} · {ticket.categoryLabel}
            {ticket.orderNumber && (
              <Link href={`/cuenta/pedidos/${ticket.orderNumber}`} className="text-brand hover:underline">
                Pedido #{ticket.orderNumber}
              </Link>
            )}
            <Badge tone={s.tone}>{s.label}</Badge>
          </span>
        }
      />
      {query.nuevo && (
        <p role="status" className="mb-4 rounded-xl bg-green-50 p-3 text-sm text-green-900">
          Recibimos tu consulta. Te avisaremos por correo cuando respondamos.
        </p>
      )}
      <div className={cn(cardClass, "space-y-6 p-4 sm:p-6")}>
        <TicketThread
          viewer="customer"
          messages={ticket.messages.map((m) => ({
            id: m.id,
            body: m.body,
            createdAt: m.createdAt,
            authorName: m.authorName,
            fromStaff: !m.fromCustomer,
          }))}
        />
        <div className="border-t border-stone-200 pt-4">
          {ticket.canReply ? (
            <TicketReplyForm action={replyMyTicketAction} ticketId={String(ticket.number)} />
          ) : (
            <p className="text-sm text-stone-600">
              Esta consulta está cerrada.{" "}
              <Link href="/cuenta/soporte/nuevo" className="text-brand hover:underline">
                Abre una nueva
              </Link>{" "}
              si necesitas algo más.
            </p>
          )}
        </div>
      </div>
      {ticket.canReply && (
        <form action={closeMyTicketAction} className="mt-4">
          <input type="hidden" name="number" value={ticket.number} />
          <SubmitButton variant="secondary" pendingText="Cerrando…">
            Mi problema está resuelto, cerrar consulta
          </SubmitButton>
        </form>
      )}
    </>
  );
}

export default function MyTicketPage(props: PageProps<"/cuenta/soporte/[number]">) {
  return (
    <Suspense fallback={<Loading />}>
      <Ticket {...props} />
    </Suspense>
  );
}
