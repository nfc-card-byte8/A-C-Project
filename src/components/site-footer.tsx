import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { listCategories } from "@/server/catalog";
import { Newsletter, NewsletterShell } from "./newsletter";
import { focusRing } from "./ui/styles";

const linkClass = `rounded-sm text-white/70 hover:text-white hover:underline underline-offset-4 ${focusRing} focus-visible:outline-white`;

export async function SiteFooter() {
  const categories = await listCategories();
  const columns = [
    {
      title: "Comprar",
      links: [
        { href: "/productos", label: "Todo el catálogo" },
        { href: "/ofertas", label: "Ofertas" },
        { href: "/marcas", label: "Marcas" },
        ...categories.map((c) => ({ href: `/productos?categoria=${c.slug}`, label: c.name })),
      ],
    },
    {
      title: "Tu cuenta",
      links: [
        { href: "/cuenta", label: "Mi perfil" },
        { href: "/cuenta/pedidos", label: "Mis pedidos" },
        { href: "/cuenta/direcciones", label: "Direcciones" },
        { href: "/carrito", label: "Carrito" },
      ],
    },
    {
      title: "Ayuda",
      links: [
        { href: "/ayuda", label: "Preguntas frecuentes" },
        { href: "/cuenta/soporte/nuevo", label: "Escribir a soporte" },
        { href: "/cuenta/soporte", label: "Mis consultas" },
      ],
    },
  ];

  return (
    <footer className="mt-20 bg-ink text-white">
      <Suspense fallback={<NewsletterShell />}>
        <Newsletter />
      </Suspense>
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-[1.3fr_repeat(3,1fr)]">
        <div>
          <Link href="/" className={`inline-flex items-center gap-3 rounded-sm ${focusRing} focus-visible:outline-white`}>
            <Image src="/logo.png" alt="" width={56} height={56} />
            <span className="font-display text-2xl font-semibold">A/C Project</span>
          </Link>
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-white/70">
            Perfumería, cuidado facial, maquillaje y moda originales, con envío a todo Ecuador. Precios en dólares con IVA
            incluido.
          </p>
        </div>
        {columns.map((col) => (
          <nav key={col.title} aria-label={col.title}>
            <h2 className="font-display text-lg font-semibold">{col.title}</h2>
            <ul className="mt-4 space-y-2.5 text-sm">
              {col.links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className={linkClass}>
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="border-t border-white/10">
        <p className="mx-auto max-w-7xl px-4 py-5 text-xs text-white/50 sm:px-6">© A/C Project, Ecuador.</p>
      </div>
    </footer>
  );
}
