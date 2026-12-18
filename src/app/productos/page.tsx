import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ProductGrid, ProductGridSkeleton } from "@/components/product-grid";
import { cn } from "@/lib/cn";
import { focusRing } from "@/components/ui/styles";
import { type CatalogQuery, type CatalogResult, catalogHref, parseCatalogQuery } from "@/domain/search";
import { listCategories, searchProducts } from "@/server/catalog";
import { ActiveFilters, Filters } from "./_components/filters";
import { FilterDrawer } from "./_components/filter-drawer";
import { SortSelect } from "./_components/sort-select";

export async function generateMetadata(props: PageProps<"/productos">): Promise<Metadata> {
  const query = parseCatalogQuery(await props.searchParams);
  if (query.q) return { title: `Resultados para “${query.q}”`, robots: { index: false } };
  if (query.categoria) {
    const cat = (await listCategories()).find((c) => c.slug === query.categoria);
    if (cat) return { title: cat.name, description: cat.description ?? undefined };
  }
  return { title: "Productos" };
}

async function Catalog({ searchParams }: { searchParams: PageProps<"/productos">["searchParams"] }) {
  const query = parseCatalogQuery(await searchParams);
  const [categories, result] = await Promise.all([listCategories(), searchProducts(query)]);
  const cats = categories.map((c) => ({ slug: c.slug, name: c.name }));
  const category = cats.find((c) => c.slug === query.categoria) ?? null;
  const activeCount =
    query.marcas.length + Number(query.minCents !== null) + Number(query.maxCents !== null) + Number(query.soloDisponibles);

  return (
    <>
      <div className="mb-4">
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
          {query.q ? `Resultados para “${query.q}”` : (category?.name ?? "Todos los productos")}
        </h1>
        <p className="mt-1 text-sm text-stone-600" aria-live="polite">
          {result.total === 1 ? "1 producto" : `${result.total} productos`}
        </p>
      </div>

      <div className="grid gap-8 lg:grid-cols-[240px_1fr]">
        <aside aria-label="Filtros" className="hidden lg:block">
          <div className="sticky top-32">
            <Filters idPrefix="f" query={query} result={result} categories={cats} />
          </div>
        </aside>

        <div className="min-w-0 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <FilterDrawer activeCount={activeCount}>
              <Filters idPrefix="fm" query={query} result={result} categories={cats} />
            </FilterDrawer>
            <SortSelect query={query} />
          </div>
          <ActiveFilters query={query} categoryName={category?.name ?? null} />
          {result.total === 0 ? <NoResults query={query} /> : <ProductGrid products={result.items} />}
          <Pagination query={query} result={result} />
        </div>
      </div>
    </>
  );
}

function NoResults({ query }: { query: CatalogQuery }) {
  return (
    <div className="rounded-2xl border border-dashed border-stone-300 bg-white p-8 text-center">
      <p className="font-medium">No encontramos productos con esos criterios.</p>
      <p className="mt-1 text-sm text-stone-600">
        {query.q ? "Revisa la ortografía o prueba con menos palabras." : "Prueba a quitar algún filtro."}
      </p>
      <Link href="/productos" className="mt-4 inline-block text-sm font-medium text-brand underline">
        Ver todos los productos
      </Link>
    </div>
  );
}

function Pagination({ query, result }: { query: CatalogQuery; result: CatalogResult }) {
  if (result.pageCount <= 1) return null;
  const pages = Array.from({ length: result.pageCount }, (_, i) => i + 1);
  return (
    <nav aria-label="Paginación" className="flex justify-center pt-4">
      <ul className="flex flex-wrap gap-1">
        {pages.map((n) => (
          <li key={n}>
            <Link
              href={catalogHref(query, { pagina: n })}
              aria-current={n === result.page ? "page" : undefined}
              className={cn(
                "flex size-11 items-center justify-center rounded-full text-sm",
                n === result.page ? "bg-brand font-semibold text-white" : "hover:bg-stone-100",
                focusRing,
              )}
            >
              <span className="sr-only">Página </span>
              {n}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export default function ProductsPage(props: PageProps<"/productos">) {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <div className="h-9 w-64 animate-pulse rounded bg-stone-200" />
          <ProductGridSkeleton />
        </div>
      }
    >
      <Catalog searchParams={props.searchParams} />
    </Suspense>
  );
}
