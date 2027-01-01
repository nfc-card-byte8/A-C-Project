/**
 * Importa el catálogo (data/catalog.json, extraído del PDF) a la base de datos.
 * Es idempotente: actualiza por slug/SKU y no borra pedidos ni carritos.
 *
 * Uso: pnpm db:seed
 *
 * PROVISIONAL hasta que se decida la política de precios y el stock real:
 * - precio de venta = importe de referencia del PDF (USD), sin margen todavía
 * - coste = importe de referencia del PDF (USD)
 * - stock = 1 unidad por variante
 * En una variante que ya existe no se tocan precio ni stock (pueden haberse editado).
 */
import "dotenv/config";
import { readFileSync } from "node:fs";
import { eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { z } from "zod";
import * as schema from "../src/db/schema";

const catalogSchema = z.object({
  categories: z.array(z.object({ slug: z.string(), name: z.string() })),
  products: z.array(
    z.object({
      slug: z.string(),
      name: z.string(),
      brand: z.string(),
      category: z.string(),
      description: z.string(),
      attributes: z.record(z.string(), z.string()),
      image: z.string(),
      variants: z.array(
        z.object({
          sku: z.string(),
          name: z.string(),
          referencePriceCents: z.number().int().nonnegative(),
          referenceCurrency: z.string().length(3),
        }),
      ),
    }),
  ),
});

const PROVISIONAL_STOCK = 1;

const catalog = catalogSchema.parse(
  JSON.parse(readFileSync(new URL("../data/catalog.json", import.meta.url), "utf8")),
);
const client = postgres(process.env.DATABASE_URL!, { max: 1 });
const db = drizzle(client, { schema });

async function main() {
  await db.transaction(async (tx) => {
    const categoryIds = new Map<string, string>();
    for (const [position, c] of catalog.categories.entries()) {
      const [row] = await tx
        .insert(schema.categories)
        .values({ ...c, position })
        .onConflictDoUpdate({ target: schema.categories.slug, set: { name: c.name, position } })
        .returning({ id: schema.categories.id });
      categoryIds.set(c.slug, row.id);
    }

    for (const p of catalog.products) {
      const categoryId = categoryIds.get(p.category);
      if (!categoryId) throw new Error(`Categoría desconocida: ${p.category}`);
      const values = {
        slug: p.slug,
        name: p.name,
        brand: p.brand,
        description: p.description,
        attributes: p.attributes,
        categoryId,
        status: "active" as const,
      };
      const [product] = await tx
        .insert(schema.products)
        .values(values)
        .onConflictDoUpdate({ target: schema.products.slug, set: values })
        .returning({ id: schema.products.id });

      await tx.delete(schema.productImages).where(eq(schema.productImages.productId, product.id));
      await tx.insert(schema.productImages).values({ productId: product.id, url: p.image, alt: p.name });

      for (const [position, v] of p.variants.entries()) {
        const [variant] = await tx
          .insert(schema.productVariants)
          .values({
            productId: product.id,
            sku: v.sku,
            name: v.name,
            position,
            priceCents: v.referencePriceCents,
            costCents: v.referencePriceCents,
            costCurrency: v.referenceCurrency,
            stock: PROVISIONAL_STOCK,
          })
          .onConflictDoUpdate({
            target: schema.productVariants.sku,
            set: { name: v.name, position, costCents: v.referencePriceCents, costCurrency: v.referenceCurrency },
          })
          // xmax = 0 solo en filas recién insertadas: así el stock inicial queda en el historial una vez.
          .returning({ id: schema.productVariants.id, inserted: sql<boolean>`xmax = 0` });
        if (variant.inserted) {
          await tx.insert(schema.inventoryMovements).values({
            variantId: variant.id,
            quantityDelta: PROVISIONAL_STOCK,
            stockAfter: PROVISIONAL_STOCK,
            reason: "initial",
            note: "Importación del catálogo",
          });
        }
      }
    }
  });
  console.log(`Catálogo importado: ${catalog.products.length} productos.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => client.end());
