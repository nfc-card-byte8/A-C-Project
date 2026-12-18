import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BanForm, RoleForm } from "@/components/admin/customer-forms";
import { PageHeader, StatCard } from "@/components/panel/panel-layout";
import { Badge } from "@/components/ui/badge";
import { cardClass } from "@/components/ui/styles";
import { cn } from "@/lib/cn";
import { formatDate, formatDateTime } from "@/lib/ecuador";
import { ORDER_STATUS, ROLE, statusInfo, TICKET_STATUS } from "@/lib/labels";
import { formatPrice } from "@/lib/money";
import { getCustomer } from "@/server/admin/customers";
import { can, getCurrentUser } from "@/server/auth";
import Loading from "../../loading";
import { banAction, setRoleAction } from "../../actions";

export const metadata: Metadata = { title: "Cliente" };

async function Customer({ params }: { params: PageProps<"/admin/clientes/[id]">["params"] }) {
  const { id } = await params;
  const [c, me] = await Promise.all([getCustomer(id), getCurrentUser()]);
  if (!c) notFound();

  return (
    <>
      <PageHeader
        title={c.name}
        description={
          <span className="flex flex-wrap items-center gap-2">
            {c.email}
            {c.phone && ` · ${c.phone}`}
            <Badge tone={c.role === "customer" ? "neutral" : "brand"}>{ROLE[c.role ?? "customer"]}</Badge>
            {c.banned && <Badge tone="danger">Suspendido</Badge>}
            {!c.emailVerified && <Badge tone="warning">Correo sin confirmar</Badge>}
          </span>
        }
      />
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Pedidos" value={c.stats.orderCount} />
        <StatCard label="Gastado" value={formatPrice(c.stats.spentCents ?? 0)} />
        <StatCard label="Consultas abiertas" value={c.stats.openTickets} />
        <StatCard label="Cliente desde" value={formatDate(c.createdAt)} />
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <section aria-labelledby="pedidos" className={cn(cardClass, "p-5")}>
          <h2 id="pedidos" className="mb-3 font-semibold">
            Pedidos
          </h2>
          <ul className="space-y-2 text-sm">
            {c.orders.map((o) => (
              <li key={o.id} className="flex flex-wrap items-center justify-between gap-2">
                <Link href={`/admin/pedidos/${o.id}`} className="font-medium hover:underline">
                  #{o.number}
                </Link>
                <Badge tone={statusInfo(ORDER_STATUS, o.status).tone}>{statusInfo(ORDER_STATUS, o.status).label}</Badge>
                <span className="text-stone-600">{formatDateTime(o.placedAt)}</span>
                <span className="font-medium">{formatPrice(o.totalCents)}</span>
              </li>
            ))}
            {c.orders.length === 0 && <li className="text-stone-600">Sin pedidos.</li>}
          </ul>
        </section>
        <section aria-labelledby="consultas" className={cn(cardClass, "p-5")}>
          <h2 id="consultas" className="mb-3 font-semibold">
            Consultas de soporte
          </h2>
          <ul className="space-y-2 text-sm">
            {c.tickets.map((t) => (
              <li key={t.id} className="flex flex-wrap items-center justify-between gap-2">
                <Link href={`/soporte/tickets/${t.id}`} className="min-w-0 truncate hover:underline">
                  #{t.number} {t.subject}
                </Link>
                <Badge tone={statusInfo(TICKET_STATUS, t.status).tone}>{statusInfo(TICKET_STATUS, t.status).label}</Badge>
              </li>
            ))}
            {c.tickets.length === 0 && <li className="text-stone-600">Sin consultas.</li>}
          </ul>
        </section>
        <section aria-labelledby="direcciones" className={cn(cardClass, "p-5 text-sm")}>
          <h2 id="direcciones" className="mb-3 font-semibold">
            Direcciones
          </h2>
          <ul className="space-y-3">
            {c.addresses.map((a) => (
              <li key={a.id}>
                <p className="font-medium">
                  {a.label} {a.isDefault && "· principal"}
                </p>
                <p className="text-stone-600">
                  {a.line1}, {a.city}, {a.province} · {a.phone}
                </p>
              </li>
            ))}
            {c.addresses.length === 0 && <li className="text-stone-600">Sin direcciones.</li>}
          </ul>
        </section>
        {(can(me, "customer:set_role") || can(me, "customer:ban")) && (
          <section aria-labelledby="gestion" className={cn(cardClass, "space-y-6 p-5")}>
            <h2 id="gestion" className="font-semibold">
              Gestión de la cuenta
            </h2>
            {can(me, "customer:set_role") && <RoleForm action={setRoleAction} userId={c.id} role={c.role ?? "customer"} />}
            {can(me, "customer:ban") && me?.id !== c.id && <BanForm action={banAction} userId={c.id} banned={!!c.banned} />}
          </section>
        )}
      </div>
    </>
  );
}

export default function CustomerPage(props: PageProps<"/admin/clientes/[id]">) {
  return (
    <Suspense fallback={<Loading />}>
      <Customer params={props.params} />
    </Suspense>
  );
}
