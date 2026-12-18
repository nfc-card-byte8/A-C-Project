import Link from "next/link";
import Form from "next/form";
import { cn } from "@/lib/cn";
import { formatPrice } from "@/lib/money";
import { buttonClass, focusRing, inputClass } from "@/components/ui/styles";
import { type CatalogQuery, type CatalogResult, catalogHref } from "@/domain/search";

type Props = {
  idPrefix: string;
  query: CatalogQuery;
  result: CatalogResult;
  categories: { slug: string; name: string }[];
};

/**
 * Panel de filtros hecho con enlaces y un formulario GET: funciona sin JavaScript,
 * cada estado tiene URL propia y el botón "atrás" del navegador deshace un filtro.
 */
export function Filters({ idPrefix, query, result, categories }: Props) {
  return (
    <div className="space-y-6 text-sm">
      <section aria-labelledby={`${idPrefix}-cat`}>
        <h2 id={`${idPrefix}-cat`} className="mb-2 font-semibold">
          Categoría
        </h2>
        <ul className="space-y-0.5">
          <FilterLink href={catalogHref(query, { categoria: null, marcas: [] })} active={!query.categoria}>
            Todas
          </FilterLink>
          {categories.map((c) => (
            <FilterLink
              key={c.slug}
              href={catalogHref(query, { categoria: c.slug, marcas: [] })}
              active={query.categoria === c.slug}
            >
              {c.name}
            </FilterLink>
          ))}
        </ul>
      </section>

      {result.brands.length > 0 && (
        <section aria-labelledby={`${idPrefix}-brand`}>
          <h2 id={`${idPrefix}-brand`} className="mb-2 font-semibold">
            Marca
          </h2>
          <ul className="max-h-72 space-y-0.5 overflow-y-auto pr-1">
            {result.brands.map((b) => {
              const checked = query.marcas.includes(b.name);
              const marcas = checked ? query.marcas.filter((m) => m !== b.name) : [...query.marcas, b.name];
              return (
                <li key={b.name}>
                  <Link
                    href={catalogHref(query, { marcas })}
                    scroll={false}
                    className={cn("flex min-h-10 items-center gap-2 rounded-lg px-2 hover:bg-stone-100", focusRing)}
                  >
                    <span
                      aria-hidden
                      className={cn(
                        "flex size-4 items-center justify-center rounded border text-[10px] text-white",
                        checked ? "border-brand bg-brand" : "border-stone-400 bg-white",
                      )}
                    >
                      {checked && "✓"}
                    </span>
                    <span className="flex-1">
                      {b.name}
                      {checked && <span className="sr-only"> (seleccionada, toca para quitar)</span>}
                    </span>
                    <span className="text-xs text-stone-500">{b.count}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section aria-labelledby={`${idPrefix}-price`}>
        <h2 id={`${idPrefix}-price`} className="mb-2 font-semibold">
          Precio (USD)
        </h2>
        <Form action="/productos" scroll={false} className="space-y-3">
          {query.q && <input type="hidden" name="q" value={query.q} />}
          {query.categoria && <input type="hidden" name="categoria" value={query.categoria} />}
          {query.marcas.map((m) => (
            <input key={m} type="hidden" name="marca" value={m} />
          ))}
          {query.orden !== "relevancia" && <input type="hidden" name="orden" value={query.orden} />}
          <div className="flex items-center gap-2">
            <div className="flex-1">
              <label htmlFor={`${idPrefix}-min`} className="sr-only">
                Precio mínimo
              </label>
              <input
                id={`${idPrefix}-min`}
                name="min"
                inputMode="decimal"
                placeholder={result.priceRange ? `Mín. ${Math.floor(result.priceRange.minCents / 100)}` : "Mín."}
                defaultValue={query.minCents !== null ? query.minCents / 100 : ""}
                className={inputClass}
              />
            </div>
            <span aria-hidden>–</span>
            <div className="flex-1">
              <label htmlFor={`${idPrefix}-max`} className="sr-only">
                Precio máximo
              </label>
              <input
                id={`${idPrefix}-max`}
                name="max"
                inputMode="decimal"
                placeholder={result.priceRange ? `Máx. ${Math.ceil(result.priceRange.maxCents / 100)}` : "Máx."}
                defaultValue={query.maxCents !== null ? query.maxCents / 100 : ""}
                className={inputClass}
              />
            </div>
          </div>
          <label className="flex min-h-10 cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              name="disponible"
              value="1"
              defaultChecked={query.soloDisponibles}
              className="size-4 accent-brand"
            />
            Solo disponibles
          </label>
          <button type="submit" className={buttonClass("secondary", "w-full")}>
            Aplicar
          </button>
        </Form>
      </section>
    </div>
  );
}

function FilterLink({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <li>
      <Link
        href={href}
        aria-current={active ? "page" : undefined}
        scroll={false}
        className={cn(
          "flex min-h-10 items-center rounded-lg px-2 hover:bg-stone-100",
          active && "bg-brand-soft font-semibold text-brand-dark hover:bg-brand-soft",
          focusRing,
        )}
      >
        {children}
      </Link>
    </li>
  );
}

/** Filtros activos como etiquetas que se quitan con un toque. */
export function ActiveFilters({
  query,
  categoryName,
}: {
  query: CatalogQuery;
  categoryName: string | null;
}) {
  const chips: { label: string; href: string }[] = [];
  if (query.q) chips.push({ label: `“${query.q}”`, href: catalogHref(query, { q: "" }) });
  if (query.categoria && categoryName)
    chips.push({ label: categoryName, href: catalogHref(query, { categoria: null, marcas: [] }) });
  for (const m of query.marcas)
    chips.push({ label: m, href: catalogHref(query, { marcas: query.marcas.filter((x) => x !== m) }) });
  if (query.minCents !== null) chips.push({ label: `Desde ${formatPrice(query.minCents)}`, href: catalogHref(query, { minCents: null }) });
  if (query.maxCents !== null) chips.push({ label: `Hasta ${formatPrice(query.maxCents)}`, href: catalogHref(query, { maxCents: null }) });
  if (query.soloDisponibles) chips.push({ label: "Solo disponibles", href: catalogHref(query, { soloDisponibles: false }) });
  if (chips.length === 0) return null;

  return (
    <ul aria-label="Filtros activos" className="flex flex-wrap gap-2">
      {chips.map((c) => (
        <li key={c.label}>
          <Link
            href={c.href}
            scroll={false}
            className={cn(
              "inline-flex min-h-9 items-center gap-1.5 rounded-full border border-brand/30 bg-brand-soft/50 px-3 text-sm text-brand-dark hover:bg-brand-soft",
              focusRing,
            )}
          >
            {c.label}
            <span aria-hidden>×</span>
            <span className="sr-only">(quitar filtro)</span>
          </Link>
        </li>
      ))}
      {chips.length > 1 && (
        <li>
          <Link href="/productos" className={cn("inline-flex min-h-9 items-center px-2 text-sm underline", focusRing)}>
            Quitar todo
          </Link>
        </li>
      )}
    </ul>
  );
}
