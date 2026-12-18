"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { CartError } from "@/domain/cart";
import { addToCart, setCartQuantity } from "@/server/cart";

export type CartActionState = { ok: boolean; message: string } | null;

const addSchema = z.object({
  variantId: z.uuid(),
  quantity: z.coerce.number().int().min(1).max(99).default(1),
});

export async function addToCartAction(_prev: CartActionState, formData: FormData): Promise<CartActionState> {
  const parsed = addSchema.safeParse({
    variantId: formData.get("variantId"),
    quantity: formData.get("quantity") ?? undefined,
  });
  if (!parsed.success) return { ok: false, message: "Selecciona una opción válida." };

  try {
    await addToCart(parsed.data.variantId, parsed.data.quantity);
  } catch (error) {
    if (error instanceof CartError) return { ok: false, message: error.message };
    throw error;
  }
  refresh();
  return { ok: true, message: "Añadido al carrito." };
}

const updateSchema = z.object({
  variantId: z.uuid(),
  quantity: z.coerce.number().int().min(0).max(99),
});

export async function updateCartLineAction(formData: FormData): Promise<void> {
  const parsed = updateSchema.safeParse({
    variantId: formData.get("variantId"),
    quantity: formData.get("quantity"),
  });
  if (!parsed.success) return;
  try {
    await setCartQuantity(parsed.data.variantId, parsed.data.quantity);
  } catch (error) {
    if (!(error instanceof CartError)) throw error;
  }
  refresh();
}
