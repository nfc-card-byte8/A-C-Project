import "server-only";
import { and, asc, eq } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/db/client";
import { categories, products } from "@/db/schema";

/** Etiqueta de caché del catálogo: el panel de administración la invalidará al editar productos. */
export const CATALOG_TAG = "catalog";

export async function listCategories() {
  "use cache";
  cacheLife("hours");
  cacheTag(CATALOG_TAG);
  return db.query.categories.findMany({ orderBy: [asc(categories.position), asc(categories.name)] });
}

export async function listActiveProducts(categorySlug?: string) {
  "use cache";
  cacheLife("hours");
  cacheTag(CATALOG_TAG);

  let categoryId: string | undefined;
  if (categorySlug) {
    const category = await db.query.categories.findFirst({ where: eq(categories.slug, categorySlug) });
    if (!category) return [];
    categoryId = category.id;
  }

  const rows = await db.query.products.findMany({
    where: and(eq(products.status, "active"), categoryId ? eq(products.categoryId, categoryId) : undefined),
    orderBy: [asc(products.name)],
    with: {
      variants: { orderBy: (v, { asc }) => [asc(v.position)] },
      images: { orderBy: (i, { asc }) => [asc(i.position)], limit: 1 },
    },
  });

  return rows.map((p) => ({
    slug: p.slug,
    name: p.name,
    brand: p.brand,
    image: p.images[0] ?? null,
    fromPriceCents: Math.min(...p.variants.map((v) => v.priceCents)),
    inStock: p.variants.some((v) => v.stock > 0),
  }));
}

export async function getProductBySlug(slug: string) {
  "use cache";
  cacheLife("hours");
  cacheTag(CATALOG_TAG);
  const product = await db.query.products.findFirst({
    where: and(eq(products.slug, slug), eq(products.status, "active")),
    with: {
      category: true,
      variants: { orderBy: (v, { asc }) => [asc(v.position)] },
      images: { orderBy: (i, { asc }) => [asc(i.position)] },
    },
  });
  return product ?? null;
}

export async function listActiveProductSlugs() {
  "use cache";
  cacheLife("hours");
  cacheTag(CATALOG_TAG);
  const rows = await db
    .select({ slug: products.slug })
    .from(products)
    .where(eq(products.status, "active"));
  return rows.map((r) => r.slug);
}
