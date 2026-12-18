import "server-only";
import { and, eq, sql } from "drizzle-orm";
import { cookies } from "next/headers";
import { db } from "@/db/client";
import { cartItems, carts, productVariants } from "@/db/schema";
import { assertQuantity, CartError, computeTotals } from "@/domain/cart";

const CART_COOKIE = "cart_id";
const CART_MAX_AGE = 60 * 60 * 24 * 30; // 30 días

export async function readCartId(): Promise<string | null> {
  const value = (await cookies()).get(CART_COOKIE)?.value;
  return value && /^[0-9a-f-]{36}$/i.test(value) ? value : null;
}

/** Solo se puede llamar desde Server Actions o Route Handlers (escribe una cookie). */
async function getOrCreateCartId(): Promise<string> {
  const existing = await readCartId();
  if (existing) {
    const found = await db.query.carts.findFirst({ where: eq(carts.id, existing), columns: { id: true } });
    if (found) return found.id;
  }
  const [cart] = await db.insert(carts).values({}).returning({ id: carts.id });
  (await cookies()).set(CART_COOKIE, cart.id, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: CART_MAX_AGE,
  });
  return cart.id;
}

export async function getCart() {
  const cartId = await readCartId();
  if (!cartId) return { lines: [], totals: computeTotals([]) };

  const items = await db.query.cartItems.findMany({
    where: eq(cartItems.cartId, cartId),
    with: { variant: { with: { product: { with: { images: { limit: 1 } } } } } },
  });

  const lines = items.map((item) => ({
    variantId: item.variantId,
    quantity: item.quantity,
    unitPriceCents: item.variant.priceCents,
    stock: item.variant.stock,
    productName: item.variant.product.name,
    productSlug: item.variant.product.slug,
    variantName: item.variant.name,
    image: item.variant.product.images[0] ?? null,
  }));

  return { lines, totals: computeTotals(lines) };
}

export async function addToCart(variantId: string, quantity: number) {
  const variant = await db.query.productVariants.findFirst({ where: eq(productVariants.id, variantId) });
  if (!variant) throw new CartError("not_found", "El producto ya no está disponible.");

  const cartId = await getOrCreateCartId();
  const current = await db.query.cartItems.findFirst({
    where: and(eq(cartItems.cartId, cartId), eq(cartItems.variantId, variantId)),
  });
  const next = assertQuantity((current?.quantity ?? 0) + quantity, variant.stock);

  await db
    .insert(cartItems)
    .values({ cartId, variantId, quantity: next })
    .onConflictDoUpdate({ target: [cartItems.cartId, cartItems.variantId], set: { quantity: next } });
  await db.update(carts).set({ updatedAt: sql`now()` }).where(eq(carts.id, cartId));
}

export async function setCartQuantity(variantId: string, quantity: number) {
  const cartId = await readCartId();
  if (!cartId) return;
  if (quantity <= 0) {
    await db.delete(cartItems).where(and(eq(cartItems.cartId, cartId), eq(cartItems.variantId, variantId)));
    return;
  }
  const variant = await db.query.productVariants.findFirst({ where: eq(productVariants.id, variantId) });
  if (!variant) throw new CartError("not_found", "El producto ya no está disponible.");
  const next = assertQuantity(quantity, variant.stock);
  await db
    .update(cartItems)
    .set({ quantity: next })
    .where(and(eq(cartItems.cartId, cartId), eq(cartItems.variantId, variantId)));
}
