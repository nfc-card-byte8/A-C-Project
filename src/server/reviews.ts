import "server-only";
import { and, count, desc, eq, inArray } from "drizzle-orm";
import { cacheLife, cacheTag, revalidateTag } from "next/cache";
import { z } from "zod";
import { db } from "@/db/client";
import { orderItems, orders, productReviews, products, users } from "@/db/schema";
import { getCurrentUser, requirePermission, requireUser } from "@/server/auth";

/**
 * Reseñas de clientes. Cualquier cliente con sesión puede opinar una vez por producto; la reseña
 * queda pendiente hasta que un administrador la aprueba. Si el cliente compró el producto
 * (pedido entregado o en camino), se marca como "compra verificada".
 */

export const REVIEWS_TAG = "reviews";

type Result<T = undefined> = { ok: true; data: T } | { ok: false; error: string; fieldErrors?: Record<string, string[]> };

export const reviewSchema = z.object({
  rating: z.coerce.number().int().min(1, "Elige de 1 a 5 estrellas.").max(5, "Elige de 1 a 5 estrellas."),
  title: z.string().trim().max(80, "El título admite hasta 80 caracteres.").optional(),
  body: z.string().trim().min(10, "Cuéntanos un poco más (mínimo 10 caracteres).").max(2000, "Máximo 2000 caracteres."),
});

export type PublicReview = {
  id: string;
  rating: number;
  title: string | null;
  body: string;
  author: string;
  verified: boolean;
  createdAt: string;
};

/** Reseñas aprobadas y resumen de valoración de un producto (cacheado, se invalida al moderar). */
export async function getProductReviews(slug: string) {
  "use cache";
  cacheLife("hours");
  cacheTag(REVIEWS_TAG);

  const product = await db.query.products.findFirst({ where: eq(products.slug, slug), columns: { id: true } });
  if (!product) return { average: 0, total: 0, distribution: [0, 0, 0, 0, 0], reviews: [] as PublicReview[] };

  const rows = await db
    .select({
      id: productReviews.id,
      rating: productReviews.rating,
      title: productReviews.title,
      body: productReviews.body,
      orderId: productReviews.orderId,
      createdAt: productReviews.createdAt,
      name: users.name,
    })
    .from(productReviews)
    .innerJoin(users, eq(users.id, productReviews.userId))
    .where(and(eq(productReviews.productId, product.id), eq(productReviews.status, "approved")))
    .orderBy(desc(productReviews.createdAt));

  const distribution = [0, 0, 0, 0, 0];
  for (const r of rows) distribution[r.rating - 1] += 1;
  const total = rows.length;
  const average = total ? rows.reduce((s, r) => s + r.rating, 0) / total : 0;
  return {
    average,
    total,
    distribution,
    reviews: rows.map<PublicReview>((r) => ({
      id: r.id,
      rating: r.rating,
      title: r.title,
      body: r.body,
      // Solo nombre e inicial del apellido, para proteger la privacidad del cliente.
      author: shortName(r.name),
      verified: r.orderId !== null,
      createdAt: r.createdAt.toISOString(),
    })),
  };
}

function shortName(name: string | null): string {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "Cliente";
  return parts.length > 1 ? `${parts[0]} ${parts[1][0]}.` : parts[0];
}

/** Estado de la reseña del cliente de la sesión para un producto (para mostrar el formulario o no). */
export async function getMyReview(slug: string) {
  const user = await getCurrentUser();
  if (!user) return { signedIn: false as const };
  const product = await db.query.products.findFirst({ where: eq(products.slug, slug), columns: { id: true } });
  if (!product) return { signedIn: true as const, review: null };
  const review = await db.query.productReviews.findFirst({
    where: and(eq(productReviews.productId, product.id), eq(productReviews.userId, user.id)),
    columns: { status: true, rating: true },
  });
  return { signedIn: true as const, review: review ?? null };
}

export async function submitReview(slug: string, input: z.input<typeof reviewSchema>): Promise<Result> {
  const user = await requireUser(`/productos/${slug}`);
  const parsed = reviewSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: Record<string, string[]> = {};
    for (const i of parsed.error.issues) (fieldErrors[i.path.join(".")] ??= []).push(i.message);
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Revisa los datos.", fieldErrors };
  }
  const product = await db.query.products.findFirst({ where: eq(products.slug, slug), columns: { id: true } });
  if (!product) return { ok: false, error: "Ese producto ya no está disponible." };

  const purchase = await db
    .select({ id: orders.id })
    .from(orders)
    .innerJoin(orderItems, eq(orderItems.orderId, orders.id))
    .where(and(eq(orders.userId, user.id), eq(orderItems.productId, product.id), inArray(orders.status, ["shipped", "delivered"])))
    .limit(1);

  const inserted = await db
    .insert(productReviews)
    .values({
      productId: product.id,
      userId: user.id,
      orderId: purchase[0]?.id ?? null,
      rating: parsed.data.rating,
      title: parsed.data.title || null,
      body: parsed.data.body,
    })
    .onConflictDoNothing()
    .returning({ id: productReviews.id });
  if (inserted.length === 0) return { ok: false, error: "Ya dejaste tu opinión sobre este producto." };
  return { ok: true, data: undefined };
}

/* ───────────── Moderación (administración) ───────────── */

export async function listReviewsForModeration(status: "pending" | "approved" | "rejected" = "pending") {
  await requirePermission("product:update");
  return db
    .select({
      id: productReviews.id,
      rating: productReviews.rating,
      title: productReviews.title,
      body: productReviews.body,
      status: productReviews.status,
      verified: productReviews.orderId,
      createdAt: productReviews.createdAt,
      productName: products.name,
      productSlug: products.slug,
      userName: users.name,
      userEmail: users.email,
    })
    .from(productReviews)
    .innerJoin(products, eq(products.id, productReviews.productId))
    .innerJoin(users, eq(users.id, productReviews.userId))
    .where(eq(productReviews.status, status))
    .orderBy(status === "pending" ? productReviews.createdAt : desc(productReviews.createdAt))
    .limit(200);
}

export async function countPendingReviews() {
  const [row] = await db.select({ n: count() }).from(productReviews).where(eq(productReviews.status, "pending"));
  return row?.n ?? 0;
}

export async function moderateReview(id: string, status: "approved" | "rejected"): Promise<Result> {
  await requirePermission("product:update");
  const [row] = await db
    .update(productReviews)
    .set({ status })
    .where(eq(productReviews.id, id))
    .returning({ productId: productReviews.productId });
  if (!row) return { ok: false, error: "No encontramos esa reseña." };
  revalidateTag(REVIEWS_TAG, { expire: 0 });
  return { ok: true, data: undefined };
}
