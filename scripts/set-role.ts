/**
 * Cambia el rol de un usuario ya registrado. Sirve para crear el primer administrador:
 * regístrate en la tienda con tu email y luego ejecuta
 *
 *   pnpm db:set-role tu@email.com admin
 *
 * Roles: customer | support | admin. Queda registrado en audit_logs.
 */
import "dotenv/config";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { z } from "zod";
import * as schema from "../src/db/schema";

const [email, role] = z
  .tuple([z.email(), z.enum(schema.userRole.enumValues)])
  .parse(process.argv.slice(2).map((a, i) => (i === 0 ? a.toLowerCase() : a)));

const client = postgres(process.env.DATABASE_URL!, { max: 1 });
const db = drizzle(client, { schema });

async function main() {
  await db.transaction(async (tx) => {
    const [before] = await tx
      .select({ id: schema.users.id, role: schema.users.role })
      .from(schema.users)
      .where(eq(schema.users.email, email));
    if (!before) throw new Error(`No hay ningún usuario con el email ${email}. Regístrate primero en la tienda.`);
    await tx.update(schema.users).set({ role }).where(eq(schema.users.id, before.id));
    await tx.insert(schema.auditLogs).values({
      action: "user.role_change",
      entityType: "user",
      entityId: before.id,
      before: { role: before.role },
      after: { role },
      metadata: { source: "cli" },
    });
  });
  console.log(`${email} ahora es ${role}.`);
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => client.end());
