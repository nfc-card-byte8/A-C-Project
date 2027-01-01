import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { listCategories } from "@/server/catalog";
import { AccountLink, AccountLinkShell } from "./account-link";
import { CartLink, CartLinkShell } from "./cart-link";
import { MobileMenu } from "./mobile-menu";
import { SearchBox, SearchForm } from "./search-box";
import { HeartIcon } from "./ui/icons";
import { focusRing } from "./ui/styles";

/**
 * Logo provisional recortado de una captura; sustituir public/logo.png por el archivo
 * original sin fondo (idealmente SVG) en cuanto esté disponible.
 */
function Brand() {
  return (
    <Link
      href="/"
      className={`flex shrink-0 items-center gap-2.5 rounded-sm text-brand ${focusRing}`}
    >
      <Image src="/logo.png" alt="" width={48} height={48} priority className="size-10 md:size-12" />
      <span className="hidden flex-col leading-none sm:flex">
        <span className="font-display font-display text-2xl font-medium text-ink">A/C Project</span>
        <span className="mt-1 text-[11px] tracking-[0.18em] text-ink-soft">perfumería y belleza</span>
      </span>
      <span className="sr-only sm:hidden">A/C Project, inicio</span>
    </Link>
  );
}

/** Franja superior con la promesa de la tienda, como las barras de aviso de las grandes tiendas de lujo. */
function AnnouncementBar() {
  return (
    <div className="bg-brand-dark text-white">
      <p className="mx-auto flex max-w-7xl items-center justify-center gap-6 px-4 py-2 text-center text-xs sm:text-[13px]">
        <span>Productos 100 % originales, garantizados</span>
        <span className="hidden text-brand-accent sm:inline" aria-hidden>
          ✦
        </span>
        <span className="hidden sm:inline">Envíos a todo Ecuador</span>
      </p>
    </div>
  );
}

/**
 * Cabecera fija: en móvil, menú + logo + cuenta + carrito y buscador a todo el ancho debajo;
 * en escritorio, buscador centrado y barra de categorías.
 * Las categorías vienen cacheadas; carrito y cuenta leen la cookie y van en Suspense.
 */
export async function SiteHeader() {
  const categories = await listCategories();
  const cats = categories.map((c) => ({ slug: c.slug, name: c.name }));

  return (
    <header className="sticky top-0 z-30 bg-white">
      <a
        href="#contenido"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-2 focus:z-50 focus:rounded-full focus:bg-brand focus:px-4 focus:py-2 focus:text-white"
      >
        Saltar al contenido
      </a>
      <AnnouncementBar />
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-2 px-2 sm:gap-4 sm:px-6 md:h-20">
        <MobileMenu categories={cats} />
        <Brand />
        <Suspense fallback={<SearchForm id="buscar" className="mx-6 hidden max-w-2xl flex-1 md:block lg:mx-10" />}>
          <SearchBox id="buscar" className="mx-6 hidden max-w-2xl flex-1 md:block lg:mx-10" />
        </Suspense>
        <nav aria-label="Cuenta y carrito" className="ml-auto flex items-center gap-1">
          <Link
            href="/ayuda"
            className={`hidden h-11 items-center rounded-sm px-3 text-sm hover:text-brand lg:flex ${focusRing}`}
          >
            Ayuda
          </Link>
          <Link
            href="/cuenta/deseos"
            aria-label="Mi lista de deseos"
            className={`hidden h-11 items-center rounded-sm px-3 hover:text-brand sm:flex ${focusRing}`}
          >
            <HeartIcon />
          </Link>
          <Suspense fallback={<AccountLinkShell />}>
            <AccountLink />
          </Suspense>
          <Suspense fallback={<CartLinkShell />}>
            <CartLink />
          </Suspense>
        </nav>
      </div>
      <div className="border-b border-line px-3 pb-3 md:hidden">
        <Suspense fallback={<SearchForm id="buscar-movil" />}>
          <SearchBox id="buscar-movil" />
        </Suspense>
      </div>
      <nav aria-label="Categorías" className="hidden bg-ink text-white lg:block">
        <ul className="mx-auto flex max-w-7xl items-stretch px-4 text-[15px] sm:px-6">
          {[{ href: "/productos", name: "Todo" }, ...cats.map((c) => ({ href: `/productos?categoria=${c.slug}`, name: c.name }))].map(
            (item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className={`block border-b-2 border-transparent px-4 py-3 hover:border-brand-accent ${focusRing} focus-visible:outline-white`}
                >
                  {item.name}
                </Link>
              </li>
            ),
          )}
          <li className="ml-auto">
            <Link
              href="/marcas"
              className={`block border-b-2 border-transparent px-4 py-3 hover:border-brand-accent ${focusRing} focus-visible:outline-white`}
            >
              Marcas
            </Link>
          </li>
          <li>
            <Link
              href="/ofertas"
              className={`block border-b-2 border-transparent px-4 py-3 font-semibold text-brand-accent hover:border-brand-accent ${focusRing} focus-visible:outline-white`}
            >
              Ofertas
            </Link>
          </li>
        </ul>
      </nav>
    </header>
  );
}
