import Link from "next/link";
import { Suspense } from "react";
import { ProductGrid, ProductGridSkeleton } from "@/components/product-grid";
import { listActiveProducts } from "@/server/catalog";

async function Featured() {
  const products = await listActiveProducts();
  return <ProductGrid products={products.slice(0, 8)} />;
}

export default function HomePage() {
  return (
    <div className="space-y-12">
      <section className="rounded-2xl bg-stone-900 px-6 py-16 text-stone-50 sm:px-12">
        <h1 className="max-w-xl text-4xl font-semibold tracking-tight">Bienvenido a A/C Project</h1>
        <p className="mt-4 max-w-xl text-stone-300">Descubre nuestro catálogo.</p>
        <Link
          href="/productos"
          className="mt-8 inline-block rounded-full bg-stone-50 px-6 py-3 text-sm font-medium text-stone-900 hover:bg-white"
        >
          Ver productos
        </Link>
      </section>
      <section>
        <h2 className="mb-6 text-xl font-semibold">Destacados</h2>
        <Suspense fallback={<ProductGridSkeleton />}>
          <Featured />
        </Suspense>
      </section>
    </div>
  );
}
