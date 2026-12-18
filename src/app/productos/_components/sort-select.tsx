"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { type CatalogQuery, catalogHref, SORT_OPTIONS, type SortKey } from "@/domain/search";

export function SortSelect({ query }: { query: CatalogQuery }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <div className="flex items-center gap-2 text-sm">
      <label htmlFor="orden" className="sr-only text-stone-600 sm:not-sr-only">
        Ordenar
      </label>
      <select
        id="orden"
        value={query.orden}
        aria-busy={pending}
        onChange={(e) =>
          startTransition(() => router.push(catalogHref(query, { orden: e.target.value as SortKey }), { scroll: false }))
        }
        className="min-h-11 rounded-lg border border-stone-300 bg-white px-2 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
      >
        {Object.entries(SORT_OPTIONS).map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </select>
    </div>
  );
}
