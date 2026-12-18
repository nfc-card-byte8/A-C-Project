import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ProductGrid, ProductGridSkeleton } from "@/components/product-grid";
import { listActiveProducts, listCategories } from "@/server/catalog";

export const metadata: Metadata = { title: "Productos" };

async function Catalog({ searchParams }: { searchParams: PageProps<"/productos">["searchParams"] }) {
  const { categoria } = await searchParams;
  const slug = typeof categoria === "string" ? categoria : undefined;
  const [categories, products] = await Promise.all([listCategories(), listActiveProducts(slug)]);

  return (
    <>
      <nav aria-label="Categorías" className="mb-8 flex flex-wrap gap-2 text-sm">
        <CategoryChip href="/productos" active={!slug} label="Todo" />
        {categories.map((c) => (
          <CategoryChip key={c.id} href={`/productos?categoria=${c.slug}`} active={slug === c.slug} label={c.name} />
        ))}
      </nav>
      <ProductGrid products={products} />
    </>
  );
}

function CategoryChip({ href, active, label }: { href: string; active: boolean; label: string }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`rounded-full border px-4 py-1.5 ${active ? "border-stone-900 bg-stone-900 text-white" : "border-stone-300 hover:border-stone-900"}`}
    >
      {label}
    </Link>
  );
}

export default function ProductsPage(props: PageProps<"/productos">) {
  return (
    <div>
      <h1 className="mb-6 text-3xl font-semibold tracking-tight">Productos</h1>
      <Suspense fallback={<ProductGridSkeleton />}>
        <Catalog searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}
