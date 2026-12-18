import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { CartLink } from "./cart-link";

/**
 * Logo provisional recortado de una captura; sustituir public/logo.png por el archivo
 * original sin fondo (idealmente SVG) en cuanto esté disponible.
 */
function Brand() {
  return (
    <Link href="/" className="flex items-center gap-3 text-lg font-semibold tracking-tight text-brand">
      <Image src="/logo.png" alt="" width={44} height={44} priority />
      <span>A/C Project</span>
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
