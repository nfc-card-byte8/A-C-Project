"use client";

import Form from "next/form";
import { useSearchParams } from "next/navigation";
import { cn } from "@/lib/cn";
import { SearchIcon } from "./ui/icons";
import { focusRing } from "./ui/styles";

/**
 * Buscador de la cabecera. Envía un GET a /productos?q=..., así funciona también sin JavaScript
 * y la búsqueda se puede compartir o guardar como enlace.
 */
export function SearchBox({ id, className }: { id: string; className?: string }) {
  const params = useSearchParams();
  return <SearchForm id={id} className={className} defaultValue={params.get("q") ?? ""} />;
}

export function SearchForm({ id, className, defaultValue = "" }: { id: string; className?: string; defaultValue?: string }) {
  return (
    <Form action="/productos" role="search" className={cn("relative", className)}>
      <label htmlFor={id} className="sr-only">
        Buscar productos
      </label>
      <input
        key={defaultValue}
        id={id}
        name="q"
        type="search"
        defaultValue={defaultValue}
        placeholder="Buscar perfumes, maquillaje, marcas…"
        autoComplete="off"
        enterKeyHint="search"
        className="block h-11 w-full rounded-sm border border-ink/70 bg-white pl-4 pr-14 text-base placeholder:text-ink-soft/80 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 sm:text-sm md:h-12"
      />
      <button
        type="submit"
        className={cn(
          "absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-r-sm bg-ink text-white hover:bg-brand",
          focusRing,
        )}
      >
        <SearchIcon width={18} height={18} />
        <span className="sr-only">Buscar</span>
      </button>
    </Form>
  );
}
