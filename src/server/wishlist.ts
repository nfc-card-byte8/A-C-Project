import "server-only";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { products, wishlistItems } from "@/db/schema";
import { getCurrentUser, requireUser } from "@/server/auth";
import { getCatalogIndex } from "@/server/catalog";

/** Lista de deseos del cliente de la sesión. */

export async function isInWishlist(productSlug: string): Promise<boolean> {
  const user = await getCurrentUser();
  if (!user) return false;
  const product = await db.query.products.findFirst({ where: eq(products.slug, productSlug), columns: { id: true } });
  if (!product) return false;
  const row = await db.query.wishlistItems.findFirst({
    where: and(eq(wishlistItems.userId, user.id), eq(wishlistItems.productId, product.id)),
    columns: { productId: true },
  });
  return Boolean(row);
}

/** Guarda o quita el producto. Devuelve si queda guardado. */
export async function toggleWishlist(productSlug: string, save: boolean): Promise<{ ok: true; data: { saved: boolean } } | { ok: false; error: string }> {
  const user = await requireUser(`/productos/${productSlug}`);
  const product = await db.query.products.findFirst({ where: eq(products.slug, productSlug), columns: { id: true } });
  if (!product) return { ok: false, error: "Ese producto ya no está disponible." };
  if (save) {
    await db.insert(wishlistItems).values({ userId: user.id, productId: product.id }).onConflictDoNothing();
  } else {
    await db.delete(wishlistItems).where(and(eq(wishlistItems.userId, user.id), eq(wishlistItems.productId, product.id)));
  }
  return { ok: true, data: { saved: save } };
}

/** Productos guardados, con los datos de la ficha del catálogo (precio y stock actuales). */
export async function listWishlist() {
  const user = await requireUser("/cuenta/deseos");
  const rows = await db
    .select({ slug: products.slug })
    .from(wishlistItems)
    .innerJoin(products, eq(products.id, wishlistItems.productId))
    .where(eq(wishlistItems.userId, user.id))
    .orderBy(desc(wishlistItems.createdAt));
  const index = new Map((await getCatalogIndex()).map((e) => [e.slug, e]));
  return rows.flatMap((r) => index.get(r.slug) ?? []);
}
