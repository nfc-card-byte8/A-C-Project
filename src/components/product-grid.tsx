import Link from "next/link";
import { cn } from "@/lib/cn";
import { focusRing } from "./ui/styles";
import { Price, savingsPercent } from "./price";
import { ProductImage } from "./product-image";

export type ProductCardData = {
  slug: string;
  name: string;
  brand: string;
  image: { url: string; alt: string } | null;
  fromPriceCents: number;
  compareAtPriceCents?: number | null;
  inStock: boolean;
};

/**
 * Ficha de producto al estilo de las tiendas de lujo: foto sobre blanco con filete fino,
 * marca en la tipografía de la casa, nombre y precio. La oferta se marca con un sello de lacre.
 */
export function ProductCard({ product: p }: { product: ProductCardData }) {
  const savings = savingsPercent(p.fromPriceCents, p.compareAtPriceCents);
  return (
    <article className="group relative flex h-full flex-col">
      <div className="relative border border-line bg-white transition-colors group-hover:border-ink/40">
        <ProductImage image={p.image} name={p.name} />
        {savings > 0 && (
          <span className="absolute left-0 top-3 bg-brand px-2 py-1 text-xs font-semibold text-white">
            -{savings} %
          </span>
        )}
        {!p.inStock && (
          <span className="absolute inset-x-0 bottom-0 bg-white/90 py-1.5 text-center text-xs font-medium text-ink-soft">
            Agotado
          </span>
        )}
      </div>
      <div className="mt-3 flex flex-1 flex-col">
        {p.brand && <p className="font-display text-[17px] font-semibold leading-tight">{p.brand}</p>}
        <h3 className={cn("mt-1 line-clamp-2 text-sm leading-snug text-ink-soft", !p.brand && "font-medium text-ink")}>
          {/* El enlace cubre toda la tarjeta: un único destino de foco por producto. */}
          <Link href={`/productos/${p.slug}`} className={`after:absolute after:inset-0 ${focusRing}`}>
            {p.name}
          </Link>
        </h3>
        <div className="mt-auto pt-2 text-[15px]">
          <Price cents={p.fromPriceCents} compareAtCents={p.compareAtPriceCents} badge={false} />
        </div>
      </div>
    </article>
  );
}

const gridClass = "grid grid-cols-2 gap-x-3 gap-y-8 sm:grid-cols-3 sm:gap-x-5 lg:grid-cols-4 xl:grid-cols-5";

export function ProductGrid({ products, emptyText }: { products: ProductCardData[]; emptyText?: string }) {
  if (products.length === 0) {
    return <p className="text-ink-soft">{emptyText ?? "No hay productos en esta sección todavía."}</p>;
  }
  return (
    <ul className={gridClass}>
      {products.map((p) => (
        <li key={p.slug}>
          <ProductCard product={p} />
        </li>
      ))}
    </ul>
  );
}

export function ProductGridSkeleton({ count = 10 }: { count?: number }) {
  return (
    <ul className={gridClass} aria-hidden>
      {Array.from({ length: count }, (_, i) => (
        <li key={i} className="aspect-[3/4] animate-pulse bg-mist" />
      ))}
    </ul>
  );
}
