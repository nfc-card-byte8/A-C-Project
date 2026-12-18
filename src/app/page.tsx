import Image from "next/image";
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
      <section className="flex items-center justify-between gap-8 rounded-2xl bg-brand px-6 py-16 text-white sm:px-12">
        <div>
        <h1 className="max-w-xl text-4xl font-semibold tracking-tight">Bienvenido a A/C Project</h1>
        <p className="mt-4 max-w-xl text-brand-soft">Descubre nuestro catálogo.</p>
        <Link
          href="/productos"
          className="mt-8 inline-block rounded-full bg-white px-6 py-3 text-sm font-medium text-brand hover:bg-brand-soft"
        >
          Ver productos
        </Link>
        </div>
        <Image src="/logo.png" alt="" width={220} height={220} className="hidden drop-shadow-xl md:block" priority />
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
