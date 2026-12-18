import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { ProductGrid } from "@/components/product-grid";
import { brandSlug, listBrands } from "@/domain/brands";
import { getCatalogIndex } from "@/server/catalog";

export async function generateStaticParams() {
  const brands = listBrands(await getCatalogIndex());
  return brands.length ? brands.map((b) => ({ marca: b.slug })) : [{ marca: "_" }];
}

async function loadBrand(slug: string) {
  const index = await getCatalogIndex();
  const products = index.filter((p) => p.brand && brandSlug(p.brand) === slug);
  if (products.length === 0) return null;
  products.sort((a, b) => Number(b.inStock) - Number(a.inStock) || a.name.localeCompare(b.name, "es"));
  return { name: products[0].brand, products };
}

export async function generateMetadata({ params }: PageProps<"/marcas/[marca]">): Promise<Metadata> {
  const brand = await loadBrand((await params).marca);
  if (!brand) return {};
  return { title: brand.name, description: `Productos originales de ${brand.name} con envío a todo Ecuador.` };
}

/** Página de marca: todos sus productos, como las boutiques de marca de las tiendas de lujo. */
export default async function BrandPage({ params }: PageProps<"/marcas/[marca]">) {
  const brand = await loadBrand((await params).marca);
  if (!brand) notFound();

  return (
    <div>
      <Breadcrumbs items={[{ href: "/", label: "Inicio" }, { href: "/marcas", label: "Marcas" }, { label: brand.name }]} />
      <header className="mb-8 border-b border-line pb-6">
        <h1 className="font-display text-4xl font-semibold sm:text-6xl">{brand.name}</h1>
        <p className="mt-3 text-ink-soft">
          {brand.products.length} {brand.products.length === 1 ? "producto original" : "productos originales"}.
        </p>
      </header>
      <ProductGrid products={brand.products} />
    </div>
  );
}
