import Link from "next/link";
import { ShieldIcon, TruckIcon, ChatIcon } from "./ui/icons";

const PROMISES = [
  { icon: TruckIcon, title: "Envíos a todo Ecuador", text: "Seguimiento de tu pedido desde tu cuenta." },
  { icon: ShieldIcon, title: "Pago seguro", text: "Tarjeta, transferencia o contra entrega." },
  { icon: ChatIcon, title: "Soporte cercano", text: "Te respondemos desde Ayuda y soporte." },
];

export function SiteFooter() {
  return (
    <footer className="mt-16 border-t border-stone-200 bg-white">
      <ul className="mx-auto grid max-w-7xl gap-6 px-4 py-8 sm:grid-cols-3 sm:px-6">
        {PROMISES.map(({ icon: Icon, title, text }) => (
          <li key={title} className="flex gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand">
              <Icon />
            </span>
            <div>
              <p className="text-sm font-semibold">{title}</p>
              <p className="text-sm text-stone-600">{text}</p>
            </div>
          </li>
        ))}
      </ul>
      <div className="border-t border-stone-100">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-6 text-sm text-stone-600 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>© A/C Project · Precios en dólares (USD)</p>
          <nav aria-label="Pie de página">
            <ul className="flex flex-wrap gap-x-5 gap-y-2">
              <li><Link href="/productos" className="hover:text-brand hover:underline">Productos</Link></li>
              <li><Link href="/cuenta" className="hover:text-brand hover:underline">Mi cuenta</Link></li>
              <li><Link href="/ayuda" className="hover:text-brand hover:underline">Ayuda y soporte</Link></li>
            </ul>
          </nav>
        </div>
      </div>
    </footer>
  );
}
