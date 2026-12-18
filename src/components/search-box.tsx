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
        className="block h-11 w-full rounded-full border border-stone-300 bg-stone-50 pl-4 pr-12 text-base placeholder:text-stone-500 focus:border-brand focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand/20 sm:text-sm"
      />
      <button
        type="submit"
        className={cn(
          "absolute inset-y-1 right-1 flex w-9 items-center justify-center rounded-full bg-brand text-white hover:bg-brand-dark",
          focusRing,
        )}
      >
        <SearchIcon width={18} height={18} />
        <span className="sr-only">Buscar</span>
      </button>
    </Form>
  );
}
