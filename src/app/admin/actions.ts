"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { FormState } from "@/lib/form-state";
import { echo, opt, str, toFormState } from "@/lib/form-utils";
import { banUser, setUserRole, unbanUser } from "@/server/admin/customers";
import { confirmManualPayment, registerRefund, setInternalNote, updateOrderStatus } from "@/server/admin/orders";
import { adjustStock, createProduct, setProductStatus, updateProduct, uploadProductImage } from "@/server/admin/products";
import { moderateReview } from "@/server/reviews";

/** "19,99" o "19.99" -> 1999. Vacío -> null. Texto no numérico -> NaN (el backend lo rechaza). */
function cents(value: string): number | null {
  const v = value.trim().replace(",", ".");
  if (!v) return null;
  const n = Number(v);
  return Number.isFinite(n) ? Math.round(n * 100) : Number.NaN;
}

const variantsJson = z.array(
  z.object({
    id: z.string().optional(),
    name: z.string(),
    sku: z.string(),
    price: z.string(),
    compareAtPrice: z.string(),
    cost: z.string(),
    stock: z.string(),
    lowStockThreshold: z.string().optional(),
  }),
);
const imagesJson = z.array(z.object({ url: z.string(), alt: z.string() }));

function productFrom(formData: FormData) {
  const variants = variantsJson.parse(JSON.parse(str(formData, "variants") || "[]"));
  const attributes: Record<string, string> = {};
  for (const [k, v] of formData) {
    if (k.startsWith("attr_") && typeof v === "string" && v.trim()) attributes[k.slice(5)] = v.trim();
  }
  return {
    name: str(formData, "name"),
    slug: opt(formData, "slug"),
    brand: str(formData, "brand"),
    description: str(formData, "description"),
    status: (str(formData, "status") || "draft") as "draft" | "active" | "archived",
    categoryId: opt(formData, "categoryId") ?? null,
    featured: formData.get("featured") === "1",
    attributes,
    images: imagesJson.parse(JSON.parse(str(formData, "images") || "[]")),
    variants: variants.map((v) => ({
      id: v.id,
      name: v.name.trim() || "Estándar",
      sku: v.sku.trim() || undefined,
      priceCents: cents(v.price) ?? Number.NaN,
      compareAtPriceCents: cents(v.compareAtPrice),
      costCents: cents(v.cost),
      costCurrency: cents(v.cost) !== null ? "USD" : null,
      // El stock de una variante existente se cambia con "Ajustar stock" (queda en el historial).
      initialStock: v.id ? undefined : Number.parseInt(v.stock || "0", 10) || 0,
      lowStockThreshold: v.lowStockThreshold ? Number.parseInt(v.lowStockThreshold, 10) : undefined,
    })),
  };
}

export async function saveProductAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const id = opt(formData, "id");
  let input;
  try {
    input = productFrom(formData);
  } catch {
    return { ok: false, message: "No pudimos leer las variantes. Recarga la página e inténtalo de nuevo.", values: echo(formData) };
  }
  const result = id ? await updateProduct(id, input) : await createProduct(input);
  if (!result.ok) {
    const fieldErrors = Object.fromEntries(
      Object.entries(result.fieldErrors ?? {}).map(([k, v]) => [k.startsWith("variants") ? "variants" : k, v]),
    );
    return { ok: false, message: result.error, fieldErrors, values: echo(formData) };
  }
  if (!id) redirect(`/admin/productos/${result.data.id}?creado=1`);
  refresh();
  return { ok: true, message: "Cambios guardados. La tienda ya muestra la versión nueva." };
}

export async function uploadImageAction(formData: FormData): Promise<{ ok: true; url: string } | { ok: false; error: string }> {
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return { ok: false, error: "Elige una imagen." };
  const result = await uploadProductImage(file);
  return result.ok ? { ok: true, url: result.data.url } : { ok: false, error: result.error };
}

export async function setProductStatusAction(formData: FormData): Promise<void> {
  await setProductStatus(str(formData, "id"), str(formData, "status") as "draft" | "active" | "archived");
  refresh();
}

export async function adjustStockAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const result = await adjustStock({
    variantId: str(formData, "variantId"),
    delta: Number.parseInt(str(formData, "delta"), 10),
    reason: (str(formData, "reason") || "manual_adjust") as "restock" | "return" | "manual_adjust",
    note: opt(formData, "note"),
  });
  if (result.ok) refresh();
  return toFormState(result, formData, result.ok ? `Stock actualizado: ${result.data.stock} unidades.` : undefined);
}

export async function updateOrderStatusAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const result = await updateOrderStatus(str(formData, "id"), {
    status: str(formData, "status") as never,
    note: opt(formData, "note"),
    carrier: opt(formData, "carrier"),
    trackingNumber: opt(formData, "trackingNumber"),
    notifyCustomer: formData.get("notify") === "1",
  });
  if (result.ok) refresh();
  return toFormState(result, formData, "Estado actualizado.");
}

export async function confirmPaymentAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const result = await confirmManualPayment(str(formData, "id"), opt(formData, "reference"));
  if (result.ok) refresh();
  return toFormState(result, formData, "Pago confirmado. Avisamos al cliente.");
}

export async function internalNoteAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const result = await setInternalNote(str(formData, "id"), str(formData, "note"));
  return toFormState(result, formData, "Nota guardada.");
}

export async function refundAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const result = await registerRefund(str(formData, "id"), {
    amountCents: cents(str(formData, "amount")) ?? 0,
    reason: str(formData, "reason"),
    restock: formData.get("restock") === "1",
  });
  if (result.ok) refresh();
  return toFormState(result, formData, "Reembolso registrado.");
}

export async function setRoleAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const result = await setUserRole(str(formData, "id"), str(formData, "role"));
  if (result.ok) refresh();
  return toFormState(result, formData, "Rol actualizado.");
}

export async function banAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const days = Number.parseInt(str(formData, "days"), 10);
  const result =
    formData.get("unban") === "1"
      ? await unbanUser(str(formData, "id"))
      : await banUser(str(formData, "id"), str(formData, "reason"), Number.isFinite(days) && days > 0 ? days : undefined);
  if (result.ok) refresh();
  return toFormState(result, formData, formData.get("unban") === "1" ? "Cuenta reactivada." : "Cuenta suspendida.");
}

export async function moderateReviewAction(formData: FormData): Promise<void> {
  const status = str(formData, "status");
  if (status !== "approved" && status !== "rejected") return;
  await moderateReview(str(formData, "id"), status);
  refresh();
}
