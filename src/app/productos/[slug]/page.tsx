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

const ATTRIBUTE_LABELS: Record<string, string> = {
  genero: "Género",
  concentracion: "Concentración",
  formato: "Formato",
};

function ProductAttributes({ attributes }: { attributes: Record<string, string | number | boolean> }) {
  const entries = Object.entries(attributes);
  if (entries.length === 0) return null;
  return (
    <dl className="mt-8 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 border-t border-stone-200 pt-6 text-sm">
      {entries.map(([key, value]) => (
        <div key={key} className="contents">
          <dt className="text-stone-500">{ATTRIBUTE_LABELS[key] ?? key}</dt>
          <dd>{String(value)}</dd>
        </div>
      ))}
    </dl>
  );
}

export default async function ProductPage(props: PageProps<"/productos/[slug]">) {
  const { slug } = await props.params;
  const product = await getProductBySlug(slug);
  if (!product) notFound();

  return (
    <article className="grid gap-10 md:grid-cols-2">
      <ProductImage image={product.images[0] ?? null} name={product.name} priority />
      <div>
        <p className="text-sm text-stone-500">
          {[product.category?.name, product.brand].filter(Boolean).join(" · ")}
        </p>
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
        <ProductAttributes attributes={product.attributes} />
      </div>
    </article>
  );
}
