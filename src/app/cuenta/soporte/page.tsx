import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { EmptyState, PageHeader } from "@/components/panel/panel-layout";
import { Badge } from "@/components/ui/badge";
import { buttonClass, cardClass, focusRing } from "@/components/ui/styles";
import { cn } from "@/lib/cn";
import { formatDateTime } from "@/lib/ecuador";
import { statusInfo, TICKET_STATUS } from "@/lib/labels";
import { listMyTickets } from "@/server/support";
import Loading from "../loading";

export const metadata: Metadata = { title: "Soporte" };

async function Tickets() {
  const tickets = await listMyTickets();
  if (tickets.length === 0) {
    return (
      <EmptyState title="No tienes consultas abiertas.">
        <p>¿Algo no va bien con un pedido o tienes una duda? Escríbenos.</p>
      </EmptyState>
    );
  }
  return (
    <ul className={cn(cardClass, "divide-y divide-stone-200")}>
      {tickets.map((t) => {
        const s = statusInfo(TICKET_STATUS, t.status);
        return (
          <li key={t.number}>
            <Link href={`/cuenta/soporte/${t.number}`} className={cn("block p-4 hover:bg-stone-50", focusRing)}>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium">{t.subject}</span>
                <Badge tone={s.tone}>{t.needsReply ? "Te respondimos" : s.label}</Badge>
              </div>
              <p className="mt-1 text-sm text-stone-600">
                #{t.number} · {t.categoryLabel}
                {t.orderNumber && ` · Pedido #${t.orderNumber}`} · {formatDateTime(t.lastMessageAt)}
              </p>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export default function MyTicketsPage() {
  return (
    <>
      <PageHeader
        title="Soporte"
        description="Tus consultas con nuestro equipo."
        actions={
          <Link href="/cuenta/soporte/nuevo" className={buttonClass("primary")}>
            Nueva consulta
          </Link>
        }
      />
      <Suspense fallback={<Loading />}>
        <Tickets />
      </Suspense>
    </>
  );
}
