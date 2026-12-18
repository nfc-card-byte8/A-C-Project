import type { Metadata } from "next";
import { savingsPercent } from "@/components/price";
import { ProductGrid } from "@/components/product-grid";
import { getCatalogIndex } from "@/server/catalog";

export const metadata: Metadata = {
  title: "Ofertas",
  description: "Productos originales con precio rebajado en A/C Project.",
};

/** Ofertas: productos con "precio antes" definido desde el panel de administración. */
export default async function OffersPage() {
  const index = await getCatalogIndex();
  const deals = index
    .filter((p) => savingsPercent(p.fromPriceCents, p.compareAtPriceCents) > 0)
    .sort(
      (a, b) =>
        Number(b.inStock) - Number(a.inStock) ||
        savingsPercent(b.fromPriceCents, b.compareAtPriceCents) - savingsPercent(a.fromPriceCents, a.compareAtPriceCents),
    );

  return (
    <div>
      <header className="mb-8 border-b border-line pb-6">
        <h1 className="font-display text-4xl font-medium sm:text-5xl">Ofertas</h1>
        <p className="mt-3 max-w-xl text-ink-soft">
          Precios rebajados en productos originales, ordenados por el mayor ahorro. Las unidades en oferta son limitadas.
        </p>
      </header>
      <ProductGrid products={deals} emptyText="Ahora mismo no hay ofertas activas. Vuelve pronto." />
    </div>
  );
}
