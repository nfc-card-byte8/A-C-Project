import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/panel/panel-layout";
import { NewTicketForm } from "@/components/support/new-ticket-form";
import { cardClass } from "@/components/ui/styles";
import { cn } from "@/lib/cn";
import { listMyOrders } from "@/server/orders";
import Loading from "../../loading";
import { createTicketAction } from "../../actions";

export const metadata: Metadata = { title: "Nueva consulta" };

async function Form({ searchParams }: { searchParams: PageProps<"/cuenta/soporte/nuevo">["searchParams"] }) {
  const [orders, { pedido }] = await Promise.all([listMyOrders(), searchParams]);
  const defaultOrder = typeof pedido === "string" && /^\d+$/.test(pedido) ? Number(pedido) : undefined;
  return (
    <div className={cn(cardClass, "p-5")}>
      <NewTicketForm action={createTicketAction} orders={orders} defaultOrder={defaultOrder} />
    </div>
  );
}

export default function NewTicketPage(props: PageProps<"/cuenta/soporte/nuevo">) {
  return (
    <>
      <PageHeader title="Nueva consulta" description="Te responderemos aquí y por correo, normalmente en menos de un día hábil." />
      <Suspense fallback={<Loading />}>
        <Form searchParams={props.searchParams} />
      </Suspense>
    </>
  );
}
