import Image from "next/image";
import Link from "next/link";
import { ProductGrid } from "@/components/product-grid";
import { buttonClass, focusRing } from "@/components/ui/styles";
import { getCatalogIndex, listCategories } from "@/server/catalog";

/** Portada: todo sale del catálogo cacheado, así que se sirve desde la capa estática. */
export default async function HomePage() {
  const [index, categories] = await Promise.all([getCatalogIndex(), listCategories()]);
  const available = index.filter((p) => p.inStock);
  const featured = available.filter((p) => p.featured).slice(0, 10);
  const newest = [...available].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 10);
  const byCategory = categories
    .map((c) => {
      const items = available.filter((p) => p.categorySlug === c.slug);
      return { ...c, items, cover: items.find((p) => p.image)?.image ?? null };
    })
    .filter((c) => c.items.length > 0);

  return (
    <div className="space-y-12">
      <section className="relative overflow-hidden rounded-3xl bg-brand px-6 py-10 text-white sm:px-12 sm:py-16">
        <div className="relative z-10 max-w-xl">
          <p className="text-sm font-medium uppercase tracking-widest text-brand-accent">Envíos a todo Ecuador</p>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-5xl">
            Perfumes, belleza y moda que te encantan
          </h1>
          <p className="mt-4 text-brand-soft">
            Fragancias árabes y de diseñador, cuidado facial coreano, maquillaje y más. Paga en dólares, como prefieras.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/productos" className={buttonClass("secondary", "border-white text-brand")}>
              Ver todo el catálogo
            </Link>
            <Link
              href="/productos?categoria=perfumeria"
              className={`inline-flex min-h-11 items-center rounded-full px-5 text-sm font-medium text-white ring-1 ring-white/60 hover:bg-white/10 ${focusRing}`}
            >
              Perfumería
            </Link>
          </div>
        </div>
        <Image
          src="/logo.png"
          alt=""
          width={260}
          height={260}
          priority
          className="pointer-events-none absolute -right-6 top-1/2 hidden -translate-y-1/2 opacity-95 drop-shadow-2xl md:block lg:right-12"
        />
      </section>

      <section aria-labelledby="categorias">
        <h2 id="categorias" className="mb-4 text-xl font-semibold">
          Compra por categoría
        </h2>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {byCategory.map((c) => (
            <li key={c.slug}>
              <Link
                href={`/productos?categoria=${c.slug}`}
                className={`group flex h-full flex-col items-center rounded-2xl border border-stone-200 bg-white p-4 text-center hover:border-brand ${focusRing}`}
              >
                <span className="relative block aspect-square w-full max-w-32">
                  {c.cover && (
                    <Image src={c.cover.url} alt="" fill sizes="128px" className="object-contain" />
                  )}
                </span>
                <span className="mt-3 font-medium group-hover:text-brand">{c.name}</span>
                <span className="text-xs text-stone-500">{c.items.length} productos</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {featured.length > 0 && (
        <section aria-labelledby="destacados">
          <h2 id="destacados" className="mb-4 text-xl font-semibold">
            Destacados
          </h2>
          <ProductGrid products={featured} />
        </section>
      )}

      <section aria-labelledby="novedades">
        <div className="mb-4 flex items-baseline justify-between">
          <h2 id="novedades" className="text-xl font-semibold">
            Novedades
          </h2>
          <Link href="/productos?orden=nuevos" className="text-sm font-medium text-brand hover:underline">
            Ver más
          </Link>
        </div>
        <ProductGrid products={newest} />
      </section>

      {byCategory.slice(0, 2).map((c) => (
        <section key={c.slug} aria-labelledby={`cat-${c.slug}`}>
          <div className="mb-4 flex items-baseline justify-between">
            <h2 id={`cat-${c.slug}`} className="text-xl font-semibold">
              {c.name}
            </h2>
            <Link href={`/productos?categoria=${c.slug}`} className="text-sm font-medium text-brand hover:underline">
              Ver todo
            </Link>
          </div>
          <ProductGrid products={c.items.slice(0, 5)} />
        </section>
      ))}
    </div>
  );
}
