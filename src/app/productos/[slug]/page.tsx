import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AddToCartForm } from "@/components/add-to-cart-form";
import { ProductImage } from "@/components/product-image";
import { getProductBySlug, listActiveProductSlugs } from "@/server/catalog";

export async function generateStaticParams() {
  const slugs = await listActiveProductSlugs();
  return slugs.map((slug) => ({ slug }));
}

export async function generateMetadata(props: PageProps<"/productos/[slug]">): Promise<Metadata> {
  const { slug } = await props.params;
  const product = await getProductBySlug(slug);
  return product ? { title: product.name, description: product.description.slice(0, 160) } : {};
}

export default async function ProductPage(props: PageProps<"/productos/[slug]">) {
  const { slug } = await props.params;
  const product = await getProductBySlug(slug);
  if (!product) notFound();

  return (
    <article className="grid gap-10 md:grid-cols-2">
      <ProductImage image={product.images[0] ?? null} name={product.name} priority />
      <div>
        {product.category && <p className="text-sm text-stone-500">{product.category.name}</p>}
        <h1 className="mt-1 text-3xl font-semibold tracking-tight">{product.name}</h1>
        <div className="mt-6">
          <AddToCartForm
            variants={product.variants.map((v) => ({
              id: v.id,
              name: v.name,
              priceCents: v.priceCents,
              compareAtPriceCents: v.compareAtPriceCents,
              stock: v.stock,
            }))}
          />
        </div>
        {product.description && (
          <p className="mt-8 whitespace-pre-line leading-relaxed text-stone-700">{product.description}</p>
        )}
      </div>
    </article>
  );
}
