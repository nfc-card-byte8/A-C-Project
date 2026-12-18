import Link from "next/link";
import { focusRing } from "./ui/styles";
import { Price } from "./price";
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

export function ProductCard({ product: p }: { product: ProductCardData }) {
  return (
    <article className="group relative flex h-full flex-col rounded-2xl border border-stone-200 bg-white p-3 transition-shadow hover:shadow-md">
      <ProductImage image={p.image} name={p.name} />
      <div className="mt-3 flex flex-1 flex-col">
        {p.brand && <p className="text-xs uppercase tracking-wide text-stone-500">{p.brand}</p>}
        <h3 className="mt-0.5 line-clamp-2 text-sm font-medium leading-snug">
          {/* El enlace cubre toda la tarjeta: un único destino de foco por producto. */}
          <Link href={`/productos/${p.slug}`} className={`rounded after:absolute after:inset-0 after:rounded-2xl ${focusRing}`}>
            {p.name}
          </Link>
        </h3>
        <div className="mt-auto pt-2 text-sm">
          <Price cents={p.fromPriceCents} compareAtCents={p.compareAtPriceCents} />
          {!p.inStock && <p className="text-xs font-medium text-red-700">Agotado</p>}
        </div>
      </div>
    </article>
  );
}

export function ProductGrid({ products, emptyText }: { products: ProductCardData[]; emptyText?: string }) {
  if (products.length === 0) {
    return <p className="text-stone-600">{emptyText ?? "No hay productos en esta sección todavía."}</p>;
  }
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5">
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
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5" aria-hidden>
      {Array.from({ length: count }, (_, i) => (
        <li key={i} className="aspect-[3/4] animate-pulse rounded-2xl bg-stone-200" />
      ))}
    </ul>
  );
}
