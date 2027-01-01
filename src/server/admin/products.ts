import "server-only";
import { randomUUID } from "node:crypto";
import { put } from "@vercel/blob";
import { and, asc, count, desc, eq, ilike, inArray, lte, notInArray, or, sql } from "drizzle-orm";
import { revalidateTag } from "next/cache";
import { z } from "zod";
import { db } from "@/db/client";
import { categories, inventoryMovements, orderItems, productImages, products, productVariants } from "@/db/schema";
import { makeSku, slugify } from "@/domain/slug";
import { requirePermission } from "@/server/auth";
import { audit } from "@/server/audit";
import { CATALOG_TAG } from "@/server/catalog";

/**
 * Gestión de productos para el panel de administración. Cada escritura exige permiso, queda en
 * audit_logs e invalida la caché del catálogo para que la tienda muestre el cambio al instante.
 */

export type AdminResult<T = undefined> = { ok: true; data: T } | { ok: false; error: string; fieldErrors?: Record<string, string[]> };

const PAGE_SIZE = 25;

function invalidateCatalog() {
  revalidateTag(CATALOG_TAG, { expire: 0 });
}

function fail(error: z.ZodError): { ok: false; error: string; fieldErrors: Record<string, string[]> } {
  const fieldErrors: Record<string, string[]> = {};
  for (const issue of error.issues) (fieldErrors[issue.path.join(".")] ??= []).push(issue.message);
  return { ok: false, error: error.issues[0]?.message ?? "Revisa los datos.", fieldErrors };
}

// ─────────────────────────── Lectura ───────────────────────────

export async function listProducts(input: { q?: string; status?: "draft" | "active" | "archived"; categoryId?: string; lowStock?: boolean; page?: number } = {}) {
  const user = await requirePermission("product:update");
  const page = Math.max(1, input.page ?? 1);
  const q = input.q?.trim();

  const lowStockIds = input.lowStock
    ? db.select({ id: productVariants.productId }).from(productVariants).where(lte(productVariants.stock, productVariants.lowStockThreshold))
    : undefined;

  const where = and(
    input.status ? eq(products.status, input.status) : undefined,
    input.categoryId ? eq(products.categoryId, input.categoryId) : undefined,
    q
      ? or(
          ilike(products.name, `%${q}%`),
          ilike(products.brand, `%${q}%`),
          inArray(products.id, db.select({ id: productVariants.productId }).from(productVariants).where(ilike(productVariants.sku, `%${q}%`))),
        )
      : undefined,
    lowStockIds ? inArray(products.id, lowStockIds) : undefined,
  );

  const [rows, [{ total }]] = await Promise.all([
    db.query.products.findMany({
      where,
      orderBy: [desc(products.updatedAt)],
      limit: PAGE_SIZE,
      offset: (page - 1) * PAGE_SIZE,
      columns: { searchVector: false },
      with: {
        category: { columns: { id: true, name: true } },
        variants: { orderBy: (v, { asc }) => [asc(v.position)], columns: { id: true, sku: true, name: true, priceCents: true, stock: true, lowStockThreshold: true, costCents: true } },
        images: { orderBy: (i, { asc }) => [asc(i.position)], limit: 1 },
      },
    }),
    db.select({ total: count() }).from(products).where(where),
  ]);

  const showCost = user.roles.includes("admin");
  return {
    page,
    pageSize: PAGE_SIZE,
    total,
    items: rows.map((p) => ({
      id: p.id,
      slug: p.slug,
      name: p.name,
      brand: p.brand,
      status: p.status,
      featured: p.featured,
      category: p.category,
      image: p.images[0] ?? null,
      stock: p.variants.reduce((s, v) => s + v.stock, 0),
      lowStock: p.variants.some((v) => v.stock <= v.lowStockThreshold),
      priceFromCents: p.variants.length ? Math.min(...p.variants.map((v) => v.priceCents)) : 0,
      variants: p.variants.map((v) => ({ ...v, costCents: showCost ? v.costCents : null })),
      updatedAt: p.updatedAt,
    })),
  };
}

export async function getProductForEdit(id: string) {
  await requirePermission("product:update");
  const product = await db.query.products.findFirst({
    where: eq(products.id, id),
    columns: { searchVector: false },
    with: {
      category: true,
      variants: { orderBy: (v, { asc }) => [asc(v.position)] },
      images: { orderBy: (i, { asc }) => [asc(i.position)] },
    },
  });
  if (!product) return null;
  const [{ sold }] = await db
    .select({ sold: sql<number>`coalesce(sum(${orderItems.quantity}), 0)::int` })
    .from(orderItems)
    .where(eq(orderItems.productId, id));
  return { ...product, unitsSold: sold };
}

export async function listCategoriesForAdmin() {
  await requirePermission("product:update");
  return db.query.categories.findMany({ orderBy: [asc(categories.position), asc(categories.name)] });
}

// ─────────────────────────── Escritura ───────────────────────────

const variantSchema = z.object({
  id: z.uuid().optional(),
  sku: z.string().trim().max(60).optional(),
  name: z.string().trim().min(1).max(80).default("Estándar"),
  options: z.record(z.string(), z.string()).default({}),
  priceCents: z.number().int("Precio no válido.").min(0, "El precio no puede ser negativo.").max(10_000_000),
  compareAtPriceCents: z.number().int().min(0).nullable().optional(),
  costCents: z.number().int().min(0).nullable().optional(),
  costCurrency: z.string().trim().length(3).nullable().optional(),
  /** Solo al crear la variante. Después el stock se cambia con adjustStock (deja rastro). */
  initialStock: z.number().int().min(0).max(100_000).optional(),
  lowStockThreshold: z.number().int().min(0).max(10_000).default(2),
});

const imageSchema = z.object({
  url: z.string().trim().refine((u) => u.startsWith("/") || /^https:\/\//.test(u), "URL de imagen no válida."),
  alt: z.string().trim().max(200).default(""),
});

export const productInputSchema = z.object({
  name: z.string().trim().min(2, "Escribe el nombre del producto.").max(160),
  slug: z.string().trim().max(80).optional(),
  brand: z.string().trim().max(80).default(""),
  description: z.string().trim().max(10_000).default(""),
  status: z.enum(["draft", "active", "archived"]).default("draft"),
  categoryId: z.uuid().nullable().optional(),
  featured: z.boolean().default(false),
  attributes: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).default({}),
  variants: z.array(variantSchema).min(1, "El producto necesita al menos una variante con precio."),
  images: z.array(imageSchema).max(12).default([]),
});
export type ProductInput = z.input<typeof productInputSchema>;

async function uniqueSlug(base: string, exceptId?: string): Promise<string> {
  const root = slugify(base) || "producto";
  for (let i = 0; i < 50; i++) {
    const candidate = i === 0 ? root : `${root}-${i + 1}`;
    const clash = await db.query.products.findFirst({ where: eq(products.slug, candidate), columns: { id: true } });
    if (!clash || clash.id === exceptId) return candidate;
  }
  return `${root}-${randomUUID().slice(0, 6)}`;
}

async function skuTaken(sku: string, exceptVariantId?: string): Promise<boolean> {
  const row = await db.query.productVariants.findFirst({ where: eq(productVariants.sku, sku), columns: { id: true } });
  return !!row && row.id !== exceptVariantId;
}

async function resolveSku(slug: string, v: z.infer<typeof variantSchema>, used: Set<string>): Promise<string> {
  let sku = (v.sku || makeSku(slug, v.name)).toUpperCase();
  let n = 2;
  while (used.has(sku) || (await skuTaken(sku, v.id))) sku = `${(v.sku || makeSku(slug, v.name)).toUpperCase()}-${n++}`;
  used.add(sku);
  return sku;
}

export async function createProduct(input: ProductInput): Promise<AdminResult<{ id: string; slug: string }>> {
  const user = await requirePermission("product:create");
  const parsed = productInputSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error);
  const data = parsed.data;

  const slug = await uniqueSlug(data.slug || data.name);
  const used = new Set<string>();
  const skus: string[] = [];
  for (const v of data.variants) skus.push(await resolveSku(slug, v, used));

  const created = await db.transaction(async (tx) => {
    const [product] = await tx
      .insert(products)
      .values({
        slug,
        name: data.name,
        brand: data.brand,
        description: data.description,
        status: data.status,
        categoryId: data.categoryId ?? null,
        featured: data.featured,
        attributes: data.attributes,
      })
      .returning({ id: products.id, slug: products.slug });

    const variants = await tx
      .insert(productVariants)
      .values(
        data.variants.map((v, i) => ({
          productId: product.id,
          sku: skus[i],
          name: v.name,
          options: v.options,
          priceCents: v.priceCents,
          compareAtPriceCents: v.compareAtPriceCents ?? null,
          costCents: v.costCents ?? null,
          costCurrency: v.costCurrency ?? null,
          stock: v.initialStock ?? 0,
          lowStockThreshold: v.lowStockThreshold,
          position: i,
        })),
      )
      .returning({ id: productVariants.id, stock: productVariants.stock });

    const withStock = variants.filter((v) => v.stock > 0);
    if (withStock.length) {
      await tx.insert(inventoryMovements).values(
        withStock.map((v) => ({ variantId: v.id, quantityDelta: v.stock, stockAfter: v.stock, reason: "initial" as const, actorId: user.id, note: "Alta del producto" })),
      );
    }
    if (data.images.length) {
      await tx.insert(productImages).values(data.images.map((img, i) => ({ productId: product.id, url: img.url, alt: img.alt || data.name, position: i })));
    }
    await audit({ actor: { id: user.id, role: user.role }, action: "product.create", entityType: "product", entityId: product.id, after: data }, tx);
    return product;
  });

  invalidateCatalog();
  return { ok: true, data: created };
}

/**
 * Actualiza ficha, variantes e imágenes. Las variantes se identifican por id: las que llegan sin id
 * se crean y las que faltan se borran (las líneas de pedidos antiguos conservan su copia).
 * El stock NO se cambia aquí: usa adjustStock para que quede registrado el motivo.
 */
export async function updateProduct(id: string, input: ProductInput): Promise<AdminResult<{ id: string; slug: string }>> {
  const user = await requirePermission("product:update");
  const parsed = productInputSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error);
  const data = parsed.data;

  const before = await db.query.products.findFirst({ where: eq(products.id, id), columns: { searchVector: false }, with: { variants: true, images: true } });
  if (!before) return { ok: false, error: "El producto ya no existe." };

  const slug = data.slug && data.slug !== before.slug ? await uniqueSlug(data.slug, id) : before.slug;
  const used = new Set<string>();
  const skus: string[] = [];
  for (const v of data.variants) skus.push(await resolveSku(slug, v, used));

  const ownIds = new Set(before.variants.map((v) => v.id));
  const foreign = data.variants.find((v) => v.id && !ownIds.has(v.id));
  if (foreign) return { ok: false, error: "Una de las variantes no pertenece a este producto." };

  await db.transaction(async (tx) => {
    await tx
      .update(products)
      .set({
        slug,
        name: data.name,
        brand: data.brand,
        description: data.description,
        status: data.status,
        categoryId: data.categoryId ?? null,
        featured: data.featured,
        attributes: data.attributes,
      })
      .where(eq(products.id, id));

    const keep = data.variants.filter((v) => v.id).map((v) => v.id!);
    await tx.delete(productVariants).where(and(eq(productVariants.productId, id), keep.length ? notInArray(productVariants.id, keep) : undefined));

    for (const [i, v] of data.variants.entries()) {
      const values = {
        sku: skus[i],
        name: v.name,
        options: v.options,
        priceCents: v.priceCents,
        compareAtPriceCents: v.compareAtPriceCents ?? null,
        costCents: v.costCents ?? null,
        costCurrency: v.costCurrency ?? null,
        lowStockThreshold: v.lowStockThreshold,
        position: i,
      };
      if (v.id) {
        await tx.update(productVariants).set(values).where(eq(productVariants.id, v.id));
      } else {
        const [nv] = await tx
          .insert(productVariants)
          .values({ ...values, productId: id, stock: v.initialStock ?? 0 })
          .returning({ id: productVariants.id, stock: productVariants.stock });
        if (nv.stock > 0) {
          await tx.insert(inventoryMovements).values({ variantId: nv.id, quantityDelta: nv.stock, stockAfter: nv.stock, reason: "initial", actorId: user.id, note: "Variante nueva" });
        }
      }
    }

    await tx.delete(productImages).where(eq(productImages.productId, id));
    if (data.images.length) {
      await tx.insert(productImages).values(data.images.map((img, i) => ({ productId: id, url: img.url, alt: img.alt || data.name, position: i })));
    }

    await audit({ actor: { id: user.id, role: user.role }, action: "product.update", entityType: "product", entityId: id, before, after: data }, tx);
  });

  invalidateCatalog();
  return { ok: true, data: { id, slug } };
}

export async function setProductStatus(id: string, status: "draft" | "active" | "archived"): Promise<AdminResult> {
  const user = await requirePermission("product:update");
  const [row] = await db.update(products).set({ status }).where(eq(products.id, id)).returning({ id: products.id });
  if (!row) return { ok: false, error: "El producto ya no existe." };
  await audit({ actor: { id: user.id, role: user.role }, action: `product.${status === "archived" ? "archive" : "status_change"}`, entityType: "product", entityId: id, after: { status } });
  invalidateCatalog();
  return { ok: true, data: undefined };
}

export const archiveProduct = (id: string) => setProductStatus(id, "archived");

/**
 * Borra un producto. Si ya se vendió alguna vez, no se borra: se archiva (deja de verse en la tienda
 * pero se conserva para informes y pedidos antiguos).
 */
export async function deleteProduct(id: string): Promise<AdminResult<{ archivedInstead: boolean }>> {
  const user = await requirePermission("product:delete");
  const before = await db.query.products.findFirst({ where: eq(products.id, id), columns: { searchVector: false }, with: { variants: true } });
  if (!before) return { ok: false, error: "El producto ya no existe." };
  const [{ n }] = await db.select({ n: count() }).from(orderItems).where(eq(orderItems.productId, id));
  if (n > 0) {
    await db.update(products).set({ status: "archived" }).where(eq(products.id, id));
    await audit({ actor: { id: user.id, role: user.role }, action: "product.archive", entityType: "product", entityId: id, metadata: { reason: "tiene ventas, no se borra" } });
    invalidateCatalog();
    return { ok: true, data: { archivedInstead: true } };
  }
  await db.transaction(async (tx) => {
    await tx.delete(products).where(eq(products.id, id));
    await audit({ actor: { id: user.id, role: user.role }, action: "product.delete", entityType: "product", entityId: id, before }, tx);
  });
  invalidateCatalog();
  return { ok: true, data: { archivedInstead: false } };
}

// ─────────────────────────── Inventario ───────────────────────────

export const adjustStockSchema = z.object({
  variantId: z.uuid(),
  /** Positivo entra (reposición, devolución), negativo sale (rotura, ajuste). */
  delta: z.number().int().refine((d) => d !== 0, "La cantidad no puede ser 0."),
  reason: z.enum(["restock", "return", "manual_adjust"]).default("manual_adjust"),
  note: z.string().trim().max(300).optional(),
});

export async function adjustStock(input: z.input<typeof adjustStockSchema>): Promise<AdminResult<{ stock: number }>> {
  const user = await requirePermission("product:update");
  const parsed = adjustStockSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error);
  const { variantId, delta, reason, note } = parsed.data;

  const result = await db.transaction(async (tx) => {
    const [updated] = await tx
      .update(productVariants)
      .set({ stock: sql`${productVariants.stock} + ${delta}` })
      .where(and(eq(productVariants.id, variantId), sql`${productVariants.stock} + ${delta} >= 0`))
      .returning({ stock: productVariants.stock, sku: productVariants.sku });
    if (!updated) return null;
    await tx.insert(inventoryMovements).values({ variantId, quantityDelta: delta, stockAfter: updated.stock, reason, actorId: user.id, note: note ?? null });
    await audit({ actor: { id: user.id, role: user.role }, action: "inventory.adjust", entityType: "variant", entityId: variantId, after: { delta, reason, note, stock: updated.stock, sku: updated.sku } }, tx);
    return updated;
  });
  if (!result) return { ok: false, error: "El stock no puede quedar negativo (o la variante ya no existe)." };
  invalidateCatalog();
  return { ok: true, data: { stock: result.stock } };
}

export async function listInventoryMovements(variantId: string, limit = 50) {
  await requirePermission("product:update");
  return db.query.inventoryMovements.findMany({
    where: eq(inventoryMovements.variantId, variantId),
    orderBy: [desc(inventoryMovements.createdAt)],
    limit,
    with: { actor: { columns: { name: true, email: true } }, order: { columns: { number: true } } },
  });
}

// ─────────────────────────── Imágenes ───────────────────────────

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/avif"]);

/**
 * Sube una foto de producto a Vercel Blob y devuelve su URL pública (para pasarla en images[]).
 * Requiere conectar un Blob store al proyecto en Vercel (crea BLOB_READ_WRITE_TOKEN).
 */
export async function uploadProductImage(file: File): Promise<AdminResult<{ url: string }>> {
  await requirePermission("product:update");
  if (!process.env.BLOB_READ_WRITE_TOKEN) return { ok: false, error: "La subida de fotos no está configurada (falta conectar Vercel Blob)." };
  if (!IMAGE_TYPES.has(file.type)) return { ok: false, error: "Sube una imagen JPG, PNG, WebP o AVIF." };
  if (file.size > MAX_IMAGE_BYTES) return { ok: false, error: "La imagen pesa más de 5 MB." };
  const ext = file.type.split("/")[1].replace("jpeg", "jpg");
  const blob = await put(`productos/${slugify(file.name.replace(/\.[^.]+$/, "")) || "foto"}.${ext}`, file, {
    access: "public",
    addRandomSuffix: true,
    contentType: file.type,
  });
  return { ok: true, data: { url: blob.url } };
}

// ─────────────────────────── Categorías ───────────────────────────

export const categoryInputSchema = z.object({
  name: z.string().trim().min(2).max(80),
  slug: z.string().trim().max(80).optional(),
  description: z.string().trim().max(500).nullable().optional(),
  parentId: z.uuid().nullable().optional(),
  position: z.number().int().default(0),
});

export async function saveCategory(id: string | null, input: z.input<typeof categoryInputSchema>): Promise<AdminResult<{ id: string }>> {
  const user = await requirePermission("product:update");
  const parsed = categoryInputSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error);
  const d = parsed.data;
  const slug = slugify(d.slug || d.name);
  const clash = await db.query.categories.findFirst({ where: eq(categories.slug, slug), columns: { id: true } });
  if (clash && clash.id !== id) return { ok: false, error: "Ya existe una categoría con ese nombre." };
  const values = { name: d.name, slug, description: d.description ?? null, parentId: d.parentId ?? null, position: d.position };
  const [row] = id
    ? await db.update(categories).set(values).where(eq(categories.id, id)).returning({ id: categories.id })
    : await db.insert(categories).values(values).returning({ id: categories.id });
  if (!row) return { ok: false, error: "La categoría ya no existe." };
  await audit({ actor: { id: user.id, role: user.role }, action: id ? "category.update" : "category.create", entityType: "category", entityId: row.id, after: values });
  invalidateCatalog();
  return { ok: true, data: row };
}
