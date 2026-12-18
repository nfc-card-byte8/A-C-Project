import Link from "next/link";
import { Suspense } from "react";
import { CartLink } from "./cart-link";

/**
 * El logo definitivo está pendiente: de momento se usa una marca de texto.
 * Cuando llegue, se sustituye solo el contenido de <Brand />.
 */
function Brand() {
  return (
    <Link href="/" className="text-lg font-semibold tracking-tight">
      A/C Project
    </Link>
  );
}

export function SiteHeader() {
  return (
    <header className="border-b border-stone-200 bg-white">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Brand />
        <nav aria-label="Principal" className="flex items-center gap-6 text-sm">
          <Link href="/productos" className="hover:underline">
            Productos
          </Link>
          <Suspense fallback={<span className="text-stone-500">Carrito</span>}>
            <CartLink />
          </Suspense>
        </nav>
      </div>
    </header>
  );
}
