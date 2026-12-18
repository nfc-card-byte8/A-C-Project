import "server-only";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/client";
import { addresses, users } from "@/db/schema";
import { getCurrentUser, requireUser } from "@/server/auth";
import { shippingAddressSchema } from "@/server/orders";

/** Perfil y direcciones del cliente. Todas las funciones actúan sobre el usuario de la sesión. */

export type AccountResult<T = undefined> = { ok: true; data: T } | { ok: false; error: string; fieldErrors?: Record<string, string[]> };

function fail(error: z.ZodError): { ok: false; error: string; fieldErrors: Record<string, string[]> } {
  const fieldErrors: Record<string, string[]> = {};
  for (const issue of error.issues) (fieldErrors[issue.path.join(".")] ??= []).push(issue.message);
  return { ok: false, error: error.issues[0]?.message ?? "Revisa los datos.", fieldErrors };
}

export const profileSchema = z
  .object({
    name: z.string().trim().min(2, "Escribe tu nombre.").max(120),
    phone: z
      .string()
      .trim()
      .regex(/^(\+?[0-9 ]{9,15})?$/, "Escribe un teléfono válido (p. ej. 0991234567).")
      .optional(),
    documentType: z.enum(["cedula", "ruc", "pasaporte", "consumidor_final"]).nullable().optional(),
    documentNumber: z.string().trim().max(20).optional(),
    marketingOptIn: z.boolean().optional(),
  })
  .refine((p) => p.documentType !== "cedula" || /^\d{10}$/.test(p.documentNumber ?? ""), { message: "La cédula tiene 10 dígitos.", path: ["documentNumber"] })
  .refine((p) => p.documentType !== "ruc" || /^\d{13}$/.test(p.documentNumber ?? ""), { message: "El RUC tiene 13 dígitos.", path: ["documentNumber"] });

export async function getProfile() {
  const user = await requireUser("/cuenta");
  const row = await db.query.users.findFirst({
    where: eq(users.id, user.id),
    columns: { id: true, name: true, email: true, emailVerified: true, phone: true, documentType: true, documentNumber: true, marketingOptIn: true, createdAt: true },
  });
  return row!;
}

export async function updateProfile(input: z.input<typeof profileSchema>): Promise<AccountResult> {
  const user = await requireUser();
  const parsed = profileSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error);
  const d = parsed.data;
  await db
    .update(users)
    .set({
      name: d.name,
      phone: d.phone || null,
      ...(d.documentType !== undefined
        ? { documentType: d.documentType, documentNumber: d.documentType && d.documentType !== "consumidor_final" ? d.documentNumber || null : null }
        : {}),
      ...(d.marketingOptIn !== undefined ? { marketingOptIn: d.marketingOptIn } : {}),
    })
    .where(eq(users.id, user.id));
  return { ok: true, data: undefined };
}

// ─────────────────────────── Direcciones ───────────────────────────

export const addressInputSchema = shippingAddressSchema.extend({
  label: z.string().trim().min(1).max(40).default("Casa"),
  isDefault: z.boolean().optional(),
});

export async function listAddresses() {
  const user = await requireUser("/cuenta/direcciones");
  return db.query.addresses.findMany({ where: eq(addresses.userId, user.id), orderBy: [desc(addresses.isDefault), desc(addresses.updatedAt)] });
}

/** Crea (id null) o actualiza una dirección. La primera dirección queda como predeterminada. */
export async function saveAddress(id: string | null, input: z.input<typeof addressInputSchema>): Promise<AccountResult<{ id: string }>> {
  const user = await requireUser();
  const parsed = addressInputSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error);
  const { isDefault, ...a } = parsed.data;
  const values = {
    label: a.label,
    recipientName: a.recipientName,
    phone: a.phone,
    province: a.province,
    city: a.city,
    parish: a.parish || null,
    line1: a.line1,
    line2: a.line2 || null,
    reference: a.reference || null,
    postalCode: a.postalCode || null,
  };

  const saved = await db.transaction(async (tx) => {
    const existing = await tx.query.addresses.findMany({ where: eq(addresses.userId, user.id), columns: { id: true, isDefault: true } });
    if (id && !existing.some((e) => e.id === id)) return null;
    const makeDefault = isDefault || existing.length === 0 || (id !== null && existing.length === 1);
    // Solo puede haber una predeterminada (índice único parcial): primero se quita la anterior.
    if (makeDefault) await tx.update(addresses).set({ isDefault: false }).where(and(eq(addresses.userId, user.id), eq(addresses.isDefault, true)));
    const [row] = id
      ? await tx
          .update(addresses)
          .set({ ...values, ...(makeDefault ? { isDefault: true } : {}) })
          .where(and(eq(addresses.id, id), eq(addresses.userId, user.id)))
          .returning({ id: addresses.id })
      : await tx
          .insert(addresses)
          .values({ ...values, userId: user.id, isDefault: makeDefault })
          .returning({ id: addresses.id });
    return row;
  });
  return saved ? { ok: true, data: saved } : { ok: false, error: "Esa dirección ya no existe." };
}

export async function setDefaultAddress(id: string): Promise<AccountResult> {
  const user = await requireUser();
  const ok = await db.transaction(async (tx) => {
    const target = await tx.query.addresses.findFirst({ where: and(eq(addresses.id, id), eq(addresses.userId, user.id)), columns: { id: true } });
    if (!target) return false;
    await tx.update(addresses).set({ isDefault: false }).where(and(eq(addresses.userId, user.id), eq(addresses.isDefault, true)));
    await tx.update(addresses).set({ isDefault: true }).where(eq(addresses.id, id));
    return true;
  });
  return ok ? { ok: true, data: undefined } : { ok: false, error: "Esa dirección ya no existe." };
}

export async function deleteAddress(id: string): Promise<AccountResult> {
  const user = await requireUser();
  await db.transaction(async (tx) => {
    const [deleted] = await tx.delete(addresses).where(and(eq(addresses.id, id), eq(addresses.userId, user.id))).returning({ isDefault: addresses.isDefault });
    if (deleted?.isDefault) {
      const next = await tx.query.addresses.findFirst({ where: eq(addresses.userId, user.id), orderBy: [desc(addresses.updatedAt)], columns: { id: true } });
      if (next) await tx.update(addresses).set({ isDefault: true }).where(eq(addresses.id, next.id));
    }
  });
  return { ok: true, data: undefined };
}

/** Suscripción al boletín de ofertas (consentimiento de marketing del cliente). */
export async function getNewsletterStatus(): Promise<{ signedIn: boolean; subscribed: boolean }> {
  const user = await getCurrentUser();
  if (!user) return { signedIn: false, subscribed: false };
  const row = await db.query.users.findFirst({ where: eq(users.id, user.id), columns: { marketingOptIn: true } });
  return { signedIn: true, subscribed: Boolean(row?.marketingOptIn) };
}

export async function setNewsletterSubscription(subscribed: boolean): Promise<AccountResult> {
  const user = await requireUser();
  await db.update(users).set({ marketingOptIn: subscribed }).where(eq(users.id, user.id));
  return { ok: true, data: undefined };
}
