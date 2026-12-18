import "server-only";
import { and, asc, eq } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/db/client";
import { categories, products } from "@/db/schema";
import { type CatalogEntry, type CatalogQuery, searchCatalog } from "@/domain/search";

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

/**
 * Índice ligero de todo el catálogo activo para búsqueda, filtros y orden (ver src/domain/search.ts).
 * Se cachea con la etiqueta del catálogo, así que se regenera cuando el panel edita productos.
 */
export async function getCatalogIndex(): Promise<CatalogEntry[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(CATALOG_TAG);

  const rows = await db.query.products.findMany({
    where: eq(products.status, "active"),
    orderBy: [asc(products.name)],
    with: {
      category: { columns: { slug: true, name: true } },
      variants: { columns: { priceCents: true, compareAtPriceCents: true, stock: true } },
      images: { orderBy: (i, { asc }) => [asc(i.position)], limit: 1, columns: { url: true, alt: true } },
    },
  });

  return rows
    .filter((p) => p.variants.length > 0)
    .map((p) => {
      const cheapest = p.variants.reduce((a, b) => (b.priceCents < a.priceCents ? b : a));
      return {
        slug: p.slug,
        name: p.name,
        brand: p.brand,
        categorySlug: p.category?.slug ?? null,
        categoryName: p.category?.name ?? null,
        description: p.description,
        image: p.images[0] ?? null,
        fromPriceCents: cheapest.priceCents,
        compareAtPriceCents:
          cheapest.compareAtPriceCents && cheapest.compareAtPriceCents > cheapest.priceCents
            ? cheapest.compareAtPriceCents
            : null,
        inStock: p.variants.some((v) => v.stock > 0),
        featured: p.featured,
        createdAt: p.createdAt.toISOString(),
      };
    });
}

export async function searchProducts(query: CatalogQuery) {
  return searchCatalog(await getCatalogIndex(), query);
}

/** Otros productos de la misma categoría (primero los de la misma marca), para la ficha. */
export async function listRelatedProducts(slug: string, limit = 4) {
  const index = await getCatalogIndex();
  const current = index.find((e) => e.slug === slug);
  if (!current) return [];
  return index
    .filter((e) => e.slug !== slug && e.categorySlug === current.categorySlug && e.inStock)
    .sort((a, b) => Number(b.brand === current.brand) - Number(a.brand === current.brand))
    .slice(0, limit);
}
