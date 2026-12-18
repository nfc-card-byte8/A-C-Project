import Image from "next/image";
import Link from "next/link";
import { savingsPercent } from "@/components/price";
import { ProductGrid } from "@/components/product-grid";
import { brandSlug } from "@/domain/brands";
import { SectionHeading } from "@/components/section-heading";
import { ShieldIcon, TruckIcon, ChatIcon } from "@/components/ui/icons";
import { buttonClass, focusRing } from "@/components/ui/styles";
import { getCatalogIndex, listCategories } from "@/server/catalog";

const PROMISES = [
  { icon: ShieldIcon, title: "Originales garantizados", text: "Revisamos cada pieza antes de enviarla." },
  { icon: TruckIcon, title: "Envíos a todo Ecuador", text: "Sigue tu pedido paso a paso desde tu cuenta." },
  { icon: ChatIcon, title: "Atención personal", text: "Escríbenos desde Ayuda y te responde una persona." },
];

/** Portada: todo sale del catálogo cacheado, así que se sirve desde la capa estática. */
export default async function HomePage() {
  const [index, categories] = await Promise.all([getCatalogIndex(), listCategories()]);
  const available = index.filter((p) => p.inStock);
  const deals = available
    .filter((p) => savingsPercent(p.fromPriceCents, p.compareAtPriceCents) > 0)
    .sort((a, b) => savingsPercent(b.fromPriceCents, b.compareAtPriceCents) - savingsPercent(a.fromPriceCents, a.compareAtPriceCents))
    .slice(0, 5);
  const featured = available.filter((p) => p.featured).slice(0, 5);
  const newest = [...available].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 10);
  const byCategory = categories
    .map((c) => {
      const items = available.filter((p) => p.categorySlug === c.slug);
      return { ...c, items, cover: items.find((p) => p.image)?.image ?? null };
    })
    .filter((c) => c.items.length > 0);

  const brandCounts = new Map<string, number>();
  for (const p of available) if (p.brand) brandCounts.set(p.brand, (brandCounts.get(p.brand) ?? 0) + 1);
  const brands = [...brandCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([name]) => name);

  return (
    <div className="space-y-16 sm:space-y-20">
      {/* Portada: la casa y su sello. */}
      <section className="-mx-4 grid overflow-hidden sm:mx-0 lg:grid-cols-[1.35fr_1fr]">
        <div className="flex flex-col justify-center bg-brand-dark px-6 py-12 text-white sm:px-12 sm:py-16 lg:py-20">
          <h1 className="font-display text-4xl leading-[1.05] font-medium sm:text-6xl">
            Perfumería original, con la elegancia de siempre.
          </h1>
          <p className="mt-6 max-w-md text-[17px] leading-relaxed text-white/80">
            Fragancias árabes y de diseñador, cuidado facial, maquillaje y moda. Elegidos uno a uno y enviados a todo
            Ecuador.
          </p>
          <div className="mt-10 flex flex-wrap gap-3">
            <Link href="/productos?categoria=perfumeria" className={buttonClass("secondary", "border-white")}>
              Comprar perfumería
            </Link>
            <Link
              href="/ofertas"
              className={`inline-flex min-h-11 items-center rounded-sm px-6 text-sm font-semibold tracking-wide text-white ring-1 ring-white/50 hover:bg-white/10 ${focusRing} focus-visible:outline-white`}
            >
              Ver ofertas
            </Link>
          </div>
        </div>
        <div className="relative hidden items-center justify-center bg-brand-soft lg:flex">
          <Image src="/logo.png" alt="" width={340} height={340} priority className="drop-shadow-[0_18px_30px_rgba(74,15,24,0.35)]" />
        </div>
      </section>

      <ul className="-mt-8 grid gap-6 border-y border-line py-6 sm:-mt-12 sm:grid-cols-3">
        {PROMISES.map(({ icon: Icon, title, text }) => (
          <li key={title} className="flex items-start gap-3 sm:justify-center">
            <Icon className="mt-0.5 shrink-0 text-brand" />
            <div>
              <p className="font-semibold">{title}</p>
              <p className="text-sm text-ink-soft">{text}</p>
            </div>
          </li>
        ))}
      </ul>

      {deals.length > 0 && (
        <section aria-labelledby="ofertas">
          <SectionHeading id="ofertas" title="Ofertas de la semana" href="/ofertas" linkText="Ver todas las ofertas" />
          <ProductGrid products={deals} />
        </section>
      )}

      {brands.length > 0 && (
        <section aria-labelledby="marcas">
          <SectionHeading id="marcas" title="Marcas" href="/marcas" linkText="Ver todas las marcas" />
          <ul className="grid grid-cols-2 border-l border-t border-line sm:grid-cols-3 lg:grid-cols-6">
            {brands.map((b) => (
              <li key={b} className="border-b border-r border-line">
                <Link
                  href={`/marcas/${brandSlug(b)}`}
                  className={`flex h-24 items-center justify-center px-3 text-center font-display text-xl font-semibold hover:bg-mist hover:text-brand ${focusRing}`}
                >
                  {b}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="categorias">
        <SectionHeading id="categorias" title="Compra por categoría" />
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 lg:grid-cols-5">
          {byCategory.map((c) => (
            <li key={c.slug}>
              <Link href={`/productos?categoria=${c.slug}`} className={`group block ${focusRing}`}>
                <span className="relative block aspect-[4/5] border border-line bg-white group-hover:border-ink/40">
                  {c.cover && <Image src={c.cover.url} alt="" fill sizes="200px" className="object-contain p-[22%]" />}
                </span>
                <span className="mt-3 block font-display text-xl font-semibold group-hover:text-brand">{c.name}</span>
                <span className="text-sm text-ink-soft">{c.items.length} productos</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {featured.length > 0 && (
        <section aria-labelledby="destacados">
          <SectionHeading id="destacados" title="Selección de la casa" href="/productos" linkText="Ver catálogo" />
          <ProductGrid products={featured} />
        </section>
      )}

      <section
        aria-labelledby="autenticidad"
        className="-mx-4 flex flex-col items-center gap-8 bg-ink px-6 py-12 text-white sm:mx-0 sm:flex-row sm:px-12"
      >
        <Image src="/logo.png" alt="" width={140} height={140} className="shrink-0" />
        <div className="max-w-2xl">
          <h2 id="autenticidad" className="font-display text-3xl font-medium sm:text-4xl">
            Garantía de autenticidad
          </h2>
          <p className="mt-3 leading-relaxed text-white/75">
            Trabajamos solo con proveedores verificados y revisamos cada pieza antes de enviarla. Si algo no te convence,
            nuestro equipo de soporte lo revisa contigo.
          </p>
          <Link href="/ayuda" className={`mt-5 inline-block text-sm font-semibold text-brand-accent underline-offset-4 hover:underline ${focusRing}`}>
            Cómo lo garantizamos
          </Link>
        </div>
      </section>

      <section aria-labelledby="novedades">
        <SectionHeading id="novedades" title="Recién llegados" href="/productos?orden=nuevos" linkText="Ver más" />
        <ProductGrid products={newest} />
      </section>
    </div>
  );
}
