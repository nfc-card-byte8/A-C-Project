import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CancelOrderForm } from "@/components/account/cancel-order-form";
import { OrderReceipt } from "@/components/account/order-receipt";
import { OrderHistory, OrderStatusCard } from "@/components/account/order-summary";
import { SubmitButton } from "@/components/forms/fields";
import { PageHeader } from "@/components/panel/panel-layout";
import { ChatIcon, ReceiptIcon } from "@/components/ui/icons";
import { buttonClass } from "@/components/ui/styles";
import { orderPdfPath } from "@/domain/whatsapp-order";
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
        <p role="status" className="mb-4 rounded-md bg-green-50 p-4 text-sm text-green-900">
          {order.whatsappUrl ? "¡Recibimos tu pedido! Falta un paso: envíanoslo por WhatsApp para coordinar el pago." : "¡Gracias por tu compra! Ya tenemos tu pedido."}
        </p>
      )}
      {result && (
        <p role="status" className={`mb-4 rounded-md p-4 text-sm ${result.tone}`}>
          {result.text}
        </p>
      )}
      <div className="space-y-6">
        <OrderStatusCard order={order}>
          {order.whatsappUrl && (
            <div className="flex flex-col gap-4 rounded-md bg-mist p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="text-sm">
                <p className="font-medium">Coordina el pago por WhatsApp</p>
                <p className="text-ink-soft">Se abre el chat con administración y tu pedido ya escrito, con el enlace al PDF. Solo tienes que enviarlo.</p>
              </div>
              <a href={order.whatsappUrl} target="_blank" rel="noopener noreferrer" className={buttonClass("primary", "shrink-0")}>
                <ChatIcon />
                Enviar pedido por WhatsApp
              </a>
            </div>
          )}
          {order.paymentInstructions.length > 0 && (
            <div className="rounded-md bg-mist p-4 text-sm">
              <p className="mb-2 font-medium">Datos para tu transferencia o depósito</p>
              <ul className="space-y-0.5">
                {order.paymentInstructions.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
              <p className="mt-2 text-ink-soft">Cuando recibamos el pago te avisaremos por correo y prepararemos tu pedido.</p>
            </div>
          )}
          <div className="flex flex-wrap gap-3">
            <a href={orderPdfPath(order.id)} target="_blank" rel="noopener" className={buttonClass("secondary")}>
              <ReceiptIcon />
              Ver pedido en PDF
            </a>
            {order.canRetryPayment && (
              <form action={retryPaymentAction}>
                <input type="hidden" name="number" value={order.number} />
                <SubmitButton pendingText="Abriendo el pago…">Pagar ahora con tarjeta</SubmitButton>
              </form>
            )}
            {order.canCancel && <CancelOrderForm action={cancelOrderAction} number={order.number} />}
          </div>
        </OrderStatusCard>
        <OrderReceipt order={order} />
        <OrderHistory history={order.timeline.map((t) => ({ status: t.status, createdAt: t.at, note: t.note }))} />
      </div>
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
