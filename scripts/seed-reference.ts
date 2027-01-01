/**
 * Datos de referencia que la tienda necesita para funcionar: métodos de envío.
 * Es idempotente: crea lo que falta y no pisa lo que se haya editado desde el panel de admin.
 *
 * Uso: pnpm db:seed:reference
 *
 * PROVISIONAL: precios y plazos de ejemplo hasta que se decida la logística real.
 * Se cambian desde el panel de admin (tabla shipping_methods / shipping_rates).
 */
import "dotenv/config";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "../src/db/schema";

const client = postgres(process.env.DATABASE_URL!, { max: 1 });
const db = drizzle(client, { schema });

const METHODS = [
  {
    code: "domicilio",
    name: "Envío a domicilio",
    description: "Entrega en todo Ecuador continental.",
    priceCents: 500,
    minDays: 1,
    maxDays: 3,
    requiresAddress: true,
    position: 0,
    rates: [{ province: "Galápagos", priceCents: 1500 }],
  },
  {
    code: "retiro",
    name: "Retiro en tienda",
    description: "Recoge tu pedido sin coste.",
    priceCents: 0,
    minDays: 0,
    maxDays: 1,
    requiresAddress: false,
    position: 1,
    rates: [],
  },
];

async function main() {
  await db.transaction(async (tx) => {
    for (const { rates, ...method } of METHODS) {
      const [row] = await tx
        .insert(schema.shippingMethods)
        .values(method)
        .onConflictDoNothing({ target: schema.shippingMethods.code })
        .returning({ id: schema.shippingMethods.id });
      if (!row) continue; // ya existía: no se toca
      if (rates.length) await tx.insert(schema.shippingRates).values(rates.map((r) => ({ ...r, methodId: row.id })));
    }
  });
  console.log("Datos de referencia listos.");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => client.end());
