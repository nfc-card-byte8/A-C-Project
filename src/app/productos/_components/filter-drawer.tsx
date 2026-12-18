"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";
import { CloseIcon, FilterIcon } from "@/components/ui/icons";
import { buttonClass, focusRing } from "@/components/ui/styles";

/** Filtros en una hoja inferior para móvil (diálogo nativo, accesible por teclado). */
export function FilterDrawer({ activeCount, children }: { activeCount: number; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const pathname = usePathname();
  const params = useSearchParams();

  useEffect(() => {
    ref.current?.close();
  }, [pathname, params]);

  return (
    <>
      <button type="button" onClick={() => ref.current?.showModal()} className={buttonClass("secondary", "lg:hidden")}>
        <FilterIcon />
        Filtros{activeCount > 0 && ` (${activeCount})`}
      </button>
      <dialog
        ref={ref}
        aria-label="Filtros"
        onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
        className="mx-0 mb-0 mt-auto max-h-[85dvh] w-full max-w-none rounded-t-2xl bg-white p-0 backdrop:bg-black/40"
      >
        <div className="sticky top-0 flex items-center justify-between border-b border-stone-200 bg-white px-4 py-2">
          <p className="font-semibold">Filtros</p>
          <button
            type="button"
            onClick={() => ref.current?.close()}
            className={`flex size-11 items-center justify-center rounded-full hover:bg-stone-100 ${focusRing}`}
          >
            <CloseIcon />
            <span className="sr-only">Cerrar filtros</span>
          </button>
        </div>
        <div className="p-4 pb-8">{children}</div>
      </dialog>
    </>
  );
}
