import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { AddToCartForm } from "@/components/add-to-cart-form";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { ProductGrid } from "@/components/product-grid";
import { ProductImage } from "@/components/product-image";
import { ProductReviews } from "@/components/reviews/product-reviews";
import { WishlistButton, WishlistButtonShell } from "@/components/wishlist/wishlist-button";
import { ShieldIcon, TruckIcon, ChatIcon } from "@/components/ui/icons";
import { focusRing } from "@/components/ui/styles";
import { brandSlug } from "@/domain/brands";
import { getProductBySlug, listActiveProductSlugs, listRelatedProducts } from "@/server/catalog";

export async function generateStaticParams() {
  const slugs = await listActiveProductSlugs();
  return slugs.map((slug) => ({ slug }));
}

export async function generateMetadata(props: PageProps<"/productos/[slug]">): Promise<Metadata> {
  const { slug } = await props.params;
  const product = await getProductBySlug(slug);
  if (!product) return {};
  const image = product.images[0]?.url;
  return {
    title: product.name,
    description: product.description.slice(0, 160),
    openGraph: { title: product.name, description: product.description.slice(0, 160), images: image ? [image] : [] },
  };
}

const ATTRIBUTE_LABELS: Record<string, string> = {
  genero: "Género",
  concentracion: "Concentración",
  formato: "Formato",
};

function ProductAttributes({ attributes, brand }: { attributes: Record<string, string | number | boolean>; brand: string }) {
  const entries = Object.entries(attributes);
  if (brand) entries.unshift(["marca", brand]);
  if (entries.length === 0) return null;
  return (
    <section aria-labelledby="detalles" className="mt-8 border-t border-line pt-6">
      <h2 id="detalles" className="mb-3 font-semibold">
        Detalles
      </h2>
      <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
        {entries.map(([key, value]) => (
          <div key={key} className="contents">
            <dt className="text-ink-soft">{key === "marca" ? "Marca" : (ATTRIBUTE_LABELS[key] ?? key)}</dt>
            <dd>{String(value)}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export default async function ProductPage(props: PageProps<"/productos/[slug]">) {
  const { slug } = await props.params;
  const product = await getProductBySlug(slug);
  if (!product) notFound();
  const related = await listRelatedProducts(slug);
  const cheapest = Math.min(...product.variants.map((v) => v.priceCents));

  // Datos estructurados para que Google muestre precio y disponibilidad.
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    brand: product.brand ? { "@type": "Brand", name: product.brand } : undefined,
    description: product.description,
    image: product.images.map((i) => i.url),
    sku: product.variants[0]?.sku,
    offers: {
      "@type": "Offer",
      priceCurrency: "USD",
      price: (cheapest / 100).toFixed(2),
      availability: product.variants.some((v) => v.stock > 0)
        ? "https://schema.org/InStock"
        : "https://schema.org/OutOfStock",
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />
      <Breadcrumbs
        items={[
          { href: "/", label: "Inicio" },
          ...(product.category
            ? [{ href: `/productos?categoria=${product.category.slug}`, label: product.category.name }]
            : [{ href: "/productos", label: "Productos" }]),
          { label: product.name },
        ]}
      />
      <article className="grid gap-8 md:grid-cols-2 lg:gap-12">
        <div className="md:sticky md:top-32 md:self-start">
          {/* Las fotos actuales miden ~108 px: se limitan a 360 px para que no se vean borrosas. */}
          <div className="flex justify-center border border-line bg-white p-8">
            <div className="w-full max-w-[360px]">
            <ProductImage
              image={product.images[0] ?? null}
              name={product.name}
              priority
              sizes="360px"
            />
            </div>
          </div>
        </div>
        <div>
          {product.brand && (
            <Link
              href={`/marcas/${brandSlug(product.brand)}`}
              className={`font-display text-2xl font-semibold hover:text-brand ${focusRing}`}
            >
              {product.brand}
            </Link>
          )}
          <h1 className="mt-1 text-xl leading-snug text-ink-soft sm:text-2xl">{product.name}</h1>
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
            <div className="mt-2">
              <Suspense fallback={<WishlistButtonShell />}>
                <WishlistButton slug={product.slug} />
              </Suspense>
            </div>
          </div>
          <ul className="mt-6 grid gap-3 border-y border-line py-5 text-sm">
            <li className="flex gap-3"><TruckIcon className="shrink-0 text-brand" />Envío a todo Ecuador. El costo se calcula al pagar.</li>
            <li className="flex gap-3"><ShieldIcon className="shrink-0 text-brand" />Producto original garantizado. Pago seguro con tarjeta, transferencia o contra entrega.</li>
            <li className="flex gap-3"><ChatIcon className="shrink-0 text-brand" />¿Dudas? Escríbenos desde Ayuda y soporte.</li>
          </ul>
          {product.description && (
            <section aria-labelledby="descripcion" className="mt-8">
              <h2 id="descripcion" className="mb-2 font-semibold">
                Descripción
              </h2>
              <p className="whitespace-pre-line leading-relaxed text-ink-soft">{product.description}</p>
            </section>
          )}
          <ProductAttributes attributes={product.attributes} brand={product.brand} />
        </div>
      </article>
      <ProductReviews slug={product.slug} />
      {related.length > 0 && (
        <section aria-labelledby="relacionados" className="mt-16">
          <h2 id="relacionados" className="mb-6 font-display text-2xl font-medium sm:text-[32px]">
            También te puede gustar
          </h2>
          <ProductGrid products={related} />
        </section>
      )}
    </>
  );
}
