"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useRef, type RefObject } from "react";
import { CloseIcon, MenuIcon } from "./ui/icons";
import { focusRing } from "./ui/styles";

type Props = { categories: { slug: string; name: string }[] };

/**
 * Menú lateral para móvil sobre <dialog> nativo: atrapa el foco, se cierra con Escape
 * y devuelve el foco al botón al cerrarse.
 */
export function MobileMenu({ categories }: Props) {
  const ref = useRef<HTMLDialogElement>(null);

  return (
    <>
      <Suspense>
        <CloseOnNavigate dialog={ref} />
      </Suspense>
      <button
        type="button"
        onClick={() => ref.current?.showModal()}
        className={`flex size-11 items-center justify-center rounded-full hover:bg-mist lg:hidden ${focusRing}`}
        aria-haspopup="dialog"
      >
        <MenuIcon />
        <span className="sr-only">Abrir menú</span>
      </button>
      <dialog
        ref={ref}
        aria-label="Menú"
        onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
        className="m-0 h-dvh max-h-none w-[85vw] max-w-sm bg-white p-0 backdrop:bg-black/40"
      >
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <span className="font-semibold text-brand">A/C Project</span>
            <button
              type="button"
              onClick={() => ref.current?.close()}
              className={`flex size-11 items-center justify-center rounded-full hover:bg-mist ${focusRing}`}
            >
              <CloseIcon />
              <span className="sr-only">Cerrar menú</span>
            </button>
          </div>
          <nav aria-label="Menú móvil" className="flex-1 overflow-y-auto px-2 py-4">
            <p className="px-3 pb-2 font-display text-lg font-semibold">Categorías</p>
            <ul>
              <MenuLink href="/productos">Todos los productos</MenuLink>
              <MenuLink href="/ofertas">Ofertas</MenuLink>
              <MenuLink href="/marcas">Marcas</MenuLink>
              {categories.map((c) => (
                <MenuLink key={c.slug} href={`/productos?categoria=${c.slug}`}>
                  {c.name}
                </MenuLink>
              ))}
            </ul>
            <p className="mt-6 px-3 pb-2 font-display text-lg font-semibold">Tu cuenta</p>
            <ul>
              <MenuLink href="/cuenta">Mi cuenta</MenuLink>
              <MenuLink href="/cuenta/pedidos">Mis pedidos</MenuLink>
              <MenuLink href="/cuenta/deseos">Lista de deseos</MenuLink>
              <MenuLink href="/carrito">Carrito</MenuLink>
              <MenuLink href="/ayuda">Ayuda y soporte</MenuLink>
            </ul>
          </nav>
        </div>
      </dialog>
    </>
  );
}

function MenuLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <li>
      <Link href={href} className={`flex min-h-11 items-center rounded-sm px-3 text-base hover:bg-mist ${focusRing}`}>
        {children}
      </Link>
    </li>
  );
}

/** Cierra el menú al navegar. Va en su propio Suspense porque leer la URL es dinámico. */
function CloseOnNavigate({ dialog }: { dialog: RefObject<HTMLDialogElement | null> }) {
  const pathname = usePathname();
  useEffect(() => {
    dialog.current?.close();
  }, [dialog, pathname]);
  return null;
}
