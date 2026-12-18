import type { Metadata } from "next";
import Link from "next/link";
import { focusRing } from "@/components/ui/styles";
import { listBrands } from "@/domain/brands";
import { getCatalogIndex } from "@/server/catalog";

export const metadata: Metadata = {
  title: "Marcas",
  description: "Todas las marcas originales de perfumería, cuidado facial, maquillaje y moda en A/C Project.",
};

/** Directorio de marcas de la A a la Z. */
export default async function BrandsPage() {
  const brands = listBrands(await getCatalogIndex());
  const groups = new Map<string, typeof brands>();
  for (const b of brands) {
    const letter = /[a-z]/i.test(b.name[0]) ? b.name[0].toUpperCase() : "#";
    groups.set(letter, [...(groups.get(letter) ?? []), b]);
  }

  return (
    <div>
      <header className="mb-8 border-b border-line pb-6">
        <h1 className="font-display text-4xl font-medium sm:text-5xl">Marcas</h1>
        <p className="mt-3 text-ink-soft">{brands.length} marcas originales, de la A a la Z.</p>
        <nav aria-label="Saltar a la letra" className="mt-5 flex flex-wrap gap-1">
          {[...groups.keys()].map((l) => (
            <a key={l} href={`#letra-${l}`} className={`flex size-10 items-center justify-center rounded-sm font-display text-lg hover:bg-mist hover:text-brand ${focusRing}`}>
              {l}
            </a>
          ))}
        </nav>
      </header>
      <div className="space-y-10">
        {[...groups.entries()].map(([letter, items]) => (
          <section key={letter} id={`letra-${letter}`} aria-labelledby={`h-${letter}`} className="grid gap-4 sm:grid-cols-[5rem_1fr]">
            <h2 id={`h-${letter}`} className="font-display text-4xl text-brand">
              {letter}
            </h2>
            <ul className="grid grid-cols-1 gap-x-8 gap-y-1 sm:grid-cols-2 lg:grid-cols-3">
              {items.map((b) => (
                <li key={b.slug}>
                  <Link href={`/marcas/${b.slug}`} className={`flex min-h-11 items-baseline justify-between gap-3 border-b border-line py-2 hover:text-brand ${focusRing}`}>
                    <span className="font-display text-xl font-semibold">{b.name}</span>
                    <span className="text-sm text-ink-soft">{b.count}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
