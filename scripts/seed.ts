/**
 * Datos de DEMOSTRACIÓN para desarrollo local. Se sustituirán por el catálogo real (PDF).
 * Uso: pnpm db:seed  (borra y vuelve a crear el catálogo)
 */
import "dotenv/config";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "../src/db/schema";

const client = postgres(process.env.DATABASE_URL!, { max: 1 });
const db = drizzle(client, { schema });

const demo = [
  {
    category: { slug: "categoria-a", name: "Categoría A" },
    products: [
      { slug: "producto-demo-1", name: "Producto demo 1", variants: [{ sku: "DEMO-1", name: "Estándar", priceCents: 1990, stock: 12 }] },
      {
        slug: "producto-demo-2",
        name: "Producto demo 2",
        variants: [
          { sku: "DEMO-2-S", name: "Pequeño", priceCents: 2490, stock: 5 },
          { sku: "DEMO-2-L", name: "Grande", priceCents: 3490, stock: 0 },
        ],
      },
    ],
  },
  {
    category: { slug: "categoria-b", name: "Categoría B" },
    products: [
      { slug: "producto-demo-3", name: "Producto demo 3", variants: [{ sku: "DEMO-3", name: "Estándar", priceCents: 990, stock: 40 }] },
      { slug: "producto-demo-4", name: "Producto demo 4", variants: [{ sku: "DEMO-4", name: "Estándar", priceCents: 5900, stock: 0 }] },
    ],
  },
];

async function main() {
  await db.transaction(async (tx) => {
    await tx.delete(schema.cartItems);
    await tx.delete(schema.products);
    await tx.delete(schema.categories);

    for (const [i, group] of demo.entries()) {
      const [category] = await tx
        .insert(schema.categories)
        .values({ ...group.category, position: i })
        .returning();
      for (const p of group.products) {
        const [product] = await tx
          .insert(schema.products)
          .values({
            slug: p.slug,
            name: p.name,
            description: "Descripción de ejemplo. Se reemplazará con los datos del catálogo.",
            status: "active",
            categoryId: category.id,
          })
          .returning();
        await tx
          .insert(schema.productVariants)
          .values(p.variants.map((v, position) => ({ ...v, productId: product.id, position })));
      }
    }
  });
  console.log("Catálogo de demostración creado.");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => client.end());
