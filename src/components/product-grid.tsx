import Link from "next/link";
import { formatPrice } from "@/lib/money";
import { ProductImage } from "./product-image";

type Item = {
  slug: string;
  name: string;
  brand: string;
  image: { url: string; alt: string } | null;
  fromPriceCents: number;
  inStock: boolean;
};

export function ProductGrid({ products }: { products: Item[] }) {
  if (products.length === 0) {
    return <p className="text-stone-500">No hay productos en esta sección todavía.</p>;
  }
  return (
    <ul className="grid grid-cols-2 gap-6 sm:grid-cols-3 lg:grid-cols-4">
      {products.map((p) => (
        <li key={p.slug}>
          <Link href={`/productos/${p.slug}`} className="group block">
            <ProductImage image={p.image} name={p.name} />
            <p className="mt-3 text-xs uppercase tracking-wide text-stone-500">{p.brand}</p>
            <h3 className="text-sm font-medium group-hover:underline">{p.name}</h3>
            <p className="text-sm text-stone-600">
              {formatPrice(p.fromPriceCents)}
              {!p.inStock && <span className="ml-2 text-red-700">Agotado</span>}
            </p>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function ProductGridSkeleton() {
  return (
    <ul className="grid grid-cols-2 gap-6 sm:grid-cols-3 lg:grid-cols-4" aria-hidden>
      {Array.from({ length: 8 }, (_, i) => (
        <li key={i} className="aspect-square animate-pulse rounded-lg bg-stone-200" />
      ))}
    </ul>
  );
}
