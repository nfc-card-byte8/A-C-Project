import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { OrderList } from "@/components/account/order-summary";
import { EmptyState, PageHeader } from "@/components/panel/panel-layout";
import { buttonClass } from "@/components/ui/styles";
import { listMyOrders } from "@/server/orders";
import Loading from "../loading";

export const metadata: Metadata = { title: "Mis pedidos" };

async function Orders() {
  const orders = await listMyOrders();
  if (orders.length === 0) {
    return (
      <EmptyState title="Todavía no tienes pedidos.">
        <Link href="/productos" className={buttonClass("primary", "mt-2")}>
          Empezar a comprar
        </Link>
      </EmptyState>
    );
  }
  return <OrderList orders={orders} hrefFor={(n) => `/cuenta/pedidos/${n}`} />;
}

export default function OrdersPage() {
  return (
    <>
      <PageHeader title="Mis pedidos" />
      <Suspense fallback={<Loading />}>
        <Orders />
      </Suspense>
    </>
  );
}
