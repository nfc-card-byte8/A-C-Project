import type { Metadata } from "next";
import Link from "next/link";
import { buttonClass, cardClass } from "@/components/ui/styles";
import { cn } from "@/lib/cn";

export const metadata: Metadata = {
  title: "Ayuda y soporte",
  description: "Preguntas frecuentes sobre pedidos, pagos y envíos en Ecuador, y contacto con soporte.",
};

const FAQ = [
  {
    q: "¿Hacen envíos a todo Ecuador?",
    a: "Sí, enviamos a las 24 provincias, incluida Galápagos. El costo y el plazo se muestran al elegir el método de entrega en el pago.",
  },
  {
    q: "¿Qué formas de pago aceptan?",
    a: "Coordinamos el pago contigo por WhatsApp. Al confirmar tu pedido verás el resumen y un botón para enviárnoslo ya escrito; en el chat acordamos la forma de pago.",
  },
  {
    q: "¿Los precios incluyen IVA?",
    a: "Sí. Todos los precios están en dólares y ya incluyen el IVA. En tu pedido verás el desglose.",
  },
  {
    q: "¿Cómo sigo mi pedido?",
    a: "Entra en Mi cuenta → Mis pedidos. Verás el estado de cada pedido y, cuando salga, el número de seguimiento.",
  },
  {
    q: "¿Puedo cambiar o devolver un producto?",
    a: "Escríbenos desde soporte indicando el número de pedido. Por higiene, perfumes y cosméticos abiertos no admiten devolución salvo defecto.",
  },
  {
    q: "¿Necesito una cuenta para comprar?",
    a: "Sí. Con tu cuenta guardas tus direcciones, ves tus pedidos y hablas con soporte sobre cada compra.",
  },
];

export default function HelpPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-10">
      <div>
        <h1 className="font-display text-3xl font-medium">Ayuda y soporte</h1>
        <p className="mt-2 text-ink-soft">Respuestas rápidas a las dudas más comunes. ¿No encuentras la tuya? Escríbenos.</p>
      </div>

      <section className={cn(cardClass, "flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between")}>
        <div>
          <h2 className="text-lg font-semibold">Habla con nuestro equipo</h2>
          <p className="text-sm text-ink-soft">Abre una consulta y te respondemos en tu cuenta y por correo.</p>
        </div>
        <Link href="/cuenta/soporte/nuevo" className={buttonClass("primary")}>
          Abrir una consulta
        </Link>
      </section>

      <section aria-labelledby="faq">
        <h2 id="faq" className="mb-4 text-xl font-semibold">
          Preguntas frecuentes
        </h2>
        <div className={cn(cardClass, "divide-y divide-line")}>
          {FAQ.map((item) => (
            <details key={item.q} className="group p-0">
              <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 px-5 font-medium hover:text-brand focus-visible:outline-2 focus-visible:outline-brand">
                {item.q}
                <span aria-hidden className="text-xl text-stone-400 transition-transform group-open:rotate-45">
                  +
                </span>
              </summary>
              <p className="px-5 pb-5 text-ink-soft">{item.a}</p>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}
