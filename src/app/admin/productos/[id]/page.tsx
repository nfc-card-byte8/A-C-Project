import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ProductForm } from "@/components/admin/product-form";
import { StockAdjustForm } from "@/components/admin/stock-adjust-form";
import { SubmitButton } from "@/components/forms/fields";
import { PageHeader } from "@/components/panel/panel-layout";
import { buttonClass, cardClass } from "@/components/ui/styles";
import { cn } from "@/lib/cn";
import { getProductForEdit, listCategoriesForAdmin } from "@/server/admin/products";
import Loading from "../../loading";
import { adjustStockAction, saveProductAction, setProductStatusAction, uploadImageAction } from "../../actions";

export const metadata: Metadata = { title: "Editar producto" };

const dollars = (c: number | null | undefined) => (c == null ? "" : (c / 100).toFixed(2));

async function Edit({ params, searchParams }: PageProps<"/admin/productos/[id]">) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const [product, categories] = await Promise.all([getProductForEdit(id), listCategoriesForAdmin()]);
  if (!product) notFound();

  return (
    <>
      <PageHeader
        title={product.name}
        description={`${product.unitsSold} unidades vendidas en total`}
        actions={
          <>
            {product.status === "active" && (
              <Link href={`/productos/${product.slug}`} className={buttonClass("secondary")} target="_blank">
                Ver en la tienda
              </Link>
            )}
            <form action={setProductStatusAction}>
              <input type="hidden" name="id" value={product.id} />
              <input type="hidden" name="status" value={product.status === "active" ? "draft" : "active"} />
              <SubmitButton variant="secondary" pendingText="…">
                {product.status === "active" ? "Ocultar de la tienda" : "Publicar"}
              </SubmitButton>
            </form>
          </>
        }
      />
      {sp.creado && (
        <p role="status" className="mb-4 rounded-xl bg-green-50 p-3 text-sm text-green-900">
          Producto creado.
        </p>
      )}
      <ProductForm
        action={saveProductAction}
        upload={uploadImageAction}
        categories={categories}
        initial={{
          id: product.id,
          name: product.name,
          slug: product.slug,
          brand: product.brand,
          categoryId: product.categoryId ?? "",
          status: product.status,
          featured: product.featured,
          description: product.description,
          attributes: Object.fromEntries(Object.entries(product.attributes).map(([k, v]) => [k, String(v)])),
          images: product.images.map((i) => ({ url: i.url, alt: i.alt })),
          variants: product.variants.map((v) => ({
            id: v.id,
            name: v.name,
            sku: v.sku,
            price: dollars(v.priceCents),
            compareAtPrice: dollars(v.compareAtPriceCents),
            cost: dollars(v.costCents),
            stock: String(v.stock),
          })),
        }}
      />
      <section aria-labelledby="ajustar" className={cn(cardClass, "mt-6 p-5")}>
        <h2 id="ajustar" className="mb-1 font-semibold">
          Ajustar stock
        </h2>
        <p className="mb-4 text-sm text-stone-600">Usa números positivos para entradas (reposición, devolución) y negativos para salidas.</p>
        <StockAdjustForm action={adjustStockAction} variants={product.variants.map((v) => ({ id: v.id, label: `${v.name} (${v.sku}) · ${v.stock} ud` }))} />
      </section>
    </>
  );
}

export default function EditProductPage(props: PageProps<"/admin/productos/[id]">) {
  return (
    <Suspense fallback={<Loading />}>
      <Edit {...props} />
    </Suspense>
  );
}
