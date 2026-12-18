import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { listCategories } from "@/server/catalog";
import { AccountLink, AccountLinkShell } from "./account-link";
import { CartLink, CartLinkShell } from "./cart-link";
import { MobileMenu } from "./mobile-menu";
import { SearchBox, SearchForm } from "./search-box";
import { focusRing } from "./ui/styles";

/**
 * Logo provisional recortado de una captura; sustituir public/logo.png por el archivo
 * original sin fondo (idealmente SVG) en cuanto esté disponible.
 */
function Brand() {
  return (
    <Link
      href="/"
      className={`flex shrink-0 items-center gap-2 rounded-lg text-lg font-semibold tracking-tight text-brand ${focusRing}`}
    >
      <Image src="/logo.png" alt="" width={40} height={40} priority />
      <span className="hidden sm:inline">A/C Project</span>
      <span className="sr-only sm:hidden">A/C Project, inicio</span>
    </Link>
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
    <header className="sticky top-0 z-30 border-b border-stone-200 bg-white/95 backdrop-blur">
      <a
        href="#contenido"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-2 focus:z-50 focus:rounded-full focus:bg-brand focus:px-4 focus:py-2 focus:text-white"
      >
        Saltar al contenido
      </a>
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-2 px-2 sm:gap-4 sm:px-6">
        <MobileMenu categories={cats} />
        <Brand />
        <Suspense fallback={<SearchForm id="buscar" className="mx-4 hidden flex-1 md:block" />}>
          <SearchBox id="buscar" className="mx-4 hidden flex-1 md:block" />
        </Suspense>
        <nav aria-label="Cuenta y carrito" className="ml-auto flex items-center gap-1">
          <Link
            href="/ayuda"
            className={`hidden h-11 items-center rounded-full px-3 text-sm hover:bg-stone-100 lg:flex ${focusRing}`}
          >
            Ayuda
          </Link>
          <Suspense fallback={<AccountLinkShell />}>
            <AccountLink />
          </Suspense>
          <Suspense fallback={<CartLinkShell />}>
            <CartLink />
          </Suspense>
        </nav>
      </div>
      <div className="px-3 pb-3 md:hidden">
        <Suspense fallback={<SearchForm id="buscar-movil" />}>
          <SearchBox id="buscar-movil" />
        </Suspense>
      </div>
      <nav aria-label="Categorías" className="hidden border-t border-stone-100 lg:block">
        <ul className="mx-auto flex max-w-7xl gap-1 px-4 text-sm sm:px-6">
          <li>
            <Link href="/productos" className={`block rounded px-3 py-2.5 hover:text-brand ${focusRing}`}>
              Todo
            </Link>
          </li>
          {cats.map((c) => (
            <li key={c.slug}>
              <Link
                href={`/productos?categoria=${c.slug}`}
                className={`block rounded px-3 py-2.5 hover:text-brand ${focusRing}`}
              >
                {c.name}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  );
}
