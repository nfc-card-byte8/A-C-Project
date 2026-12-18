import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CancelOrderForm } from "@/components/account/cancel-order-form";
import { OrderDetail } from "@/components/account/order-summary";
import { SubmitButton } from "@/components/forms/fields";
import { PageHeader } from "@/components/panel/panel-layout";
import { buttonClass } from "@/components/ui/styles";
import { getMyOrder } from "@/server/orders";
import Loading from "../../loading";
import { cancelOrderAction, retryPaymentAction } from "../../actions";

export async function generateMetadata(props: PageProps<"/cuenta/pedidos/[number]">): Promise<Metadata> {
  const { number } = await props.params;
  return { title: `Pedido #${number}` };
}

const PAYMENT_RESULT: Record<string, { tone: string; text: string }> = {
  aprobado: { tone: "bg-green-50 text-green-900", text: "¡Pago aprobado! Ya estamos preparando tu pedido." },
  rechazado: { tone: "bg-red-50 text-red-800", text: "El banco rechazó el pago. Puedes intentarlo de nuevo con otra tarjeta." },
  cancelado: { tone: "bg-amber-50 text-amber-900", text: "Cancelaste el pago. Tu pedido sigue reservado un rato: puedes pagarlo ahora." },
  error: { tone: "bg-red-50 text-red-800", text: "No pudimos confirmar el pago. Si se te cobró, escríbenos y lo revisamos." },
};

async function Order({ params, searchParams }: PageProps<"/cuenta/pedidos/[number]">) {
  const [{ number }, query] = await Promise.all([params, searchParams]);
  const order = await getMyOrder(Number(number));
  if (!order) notFound();
  const result = typeof query.pago === "string" ? PAYMENT_RESULT[query.pago] : undefined;

  return (
    <>
      <PageHeader
        title={`Pedido #${order.number}`}
        actions={
          <Link href={`/cuenta/soporte/nuevo?pedido=${order.number}`} className={buttonClass("secondary")}>
            Ayuda con este pedido
          </Link>
        }
      />
      {query.nuevo && (
        <p role="status" className="mb-4 rounded-xl bg-green-50 p-4 text-sm text-green-900">
          ¡Gracias por tu compra! Te enviamos la confirmación por correo.
        </p>
      )}
      {result && (
        <p role="status" className={`mb-4 rounded-xl p-4 text-sm ${result.tone}`}>
          {result.text}
        </p>
      )}
      <OrderDetail
        order={{
          number: order.number,
          status: order.status,
          placedAt: order.placedAt,
          paymentMethod: order.paymentMethod,
          shippingMethodName: order.shippingMethodName,
          carrier: order.carrier,
          trackingNumber: order.trackingNumber,
          shippingAddress: order.shippingAddress,
          items: order.items,
          subtotalCents: order.subtotalCents,
          discountCents: order.discountCents,
          shippingCents: order.shippingCents,
          taxCents: order.taxCents,
          totalCents: order.totalCents,
          history: order.timeline.map((t) => ({ status: t.status, createdAt: t.at, note: t.note })),
        }}
        actions={
          <>
            {order.paymentInstructions.length > 0 && (
              <div className="rounded-xl bg-stone-50 p-4 text-sm">
                <p className="mb-2 font-medium">Datos para tu transferencia o depósito</p>
                <ul className="space-y-0.5">
                  {order.paymentInstructions.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
                <p className="mt-2 text-stone-600">Cuando recibamos el pago te avisaremos por correo y prepararemos tu pedido.</p>
              </div>
            )}
            <div className="flex flex-wrap gap-3">
              {order.canRetryPayment && (
                <form action={retryPaymentAction}>
                  <input type="hidden" name="number" value={order.number} />
                  <SubmitButton pendingText="Abriendo el pago…">Pagar ahora con tarjeta</SubmitButton>
                </form>
              )}
              {order.canCancel && <CancelOrderForm action={cancelOrderAction} number={order.number} />}
            </div>
          </>
        }
      />
    </>
  );
}

export default function OrderPage(props: PageProps<"/cuenta/pedidos/[number]">) {
  return (
    <Suspense fallback={<Loading />}>
      <Order {...props} />
    </Suspense>
  );
}
