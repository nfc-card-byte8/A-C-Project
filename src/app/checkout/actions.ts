"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import type { FormState } from "@/lib/form-state";
import { echo, opt, str } from "@/lib/form-utils";
import { type CheckoutQuote, placeOrder, quoteCheckout } from "@/server/orders";

/** Recalcula importes al cambiar envío, provincia o cupón. El servidor es la única fuente de precios. */
export async function quoteAction(input: { shippingMethod: string; province?: string; couponCode?: string }): Promise<CheckoutQuote> {
  return quoteCheckout(input);
}

export async function placeOrderAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const addressId = str(formData, "addressId");
  const useNew = !addressId || addressId === "new";
  const documentType = (str(formData, "documentType") || "consumidor_final") as "cedula" | "ruc" | "pasaporte" | "consumidor_final";

  const result = await placeOrder({
    shippingMethod: str(formData, "shippingMethod"),
    addressId: useNew ? undefined : addressId,
    shippingAddress:
      useNew && str(formData, "line1")
        ? {
            recipientName: str(formData, "recipientName"),
            phone: str(formData, "phone"),
            province: str(formData, "province") as never,
            city: str(formData, "city"),
            parish: opt(formData, "parish"),
            line1: str(formData, "line1"),
            line2: opt(formData, "line2"),
            reference: opt(formData, "reference"),
          }
        : undefined,
    saveAddress: useNew && formData.get("saveAddress") === "1",
    billing:
      documentType === "consumidor_final"
        ? { documentType }
        : { documentType, documentNumber: str(formData, "documentNumber"), name: str(formData, "billingName") },
    paymentMethod: str(formData, "paymentMethod") as never,
    couponCode: opt(formData, "couponCode"),
    notes: opt(formData, "notes"),
  });

  if (!result.ok) {
    // El backend nombra el campo con su ruta ("shippingAddress.city", "billing.name"…): lo pasamos al nombre del input.
    const field = result.field
      ?.replace(/^shippingAddress\./, "")
      .replace(/^billing\.name$/, "billingName")
      .replace(/^billing\./, "");
    return { ok: false, message: result.error, fieldErrors: field ? { [field]: [result.error] } : undefined, values: echo(formData) };
  }
  refresh(); // el carrito de la cabecera queda vacío
  redirect(result.next.url);
}
