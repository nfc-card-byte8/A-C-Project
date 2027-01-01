import { createHmac } from "node:crypto";

export const AUTH_SECRET_MIN_LENGTH = 32;

/**
 * Secreto de Better Auth a partir de las variables de entorno.
 *
 * - Una clave válida (32 caracteres o más) se usa siempre.
 * - Una clave demasiado corta se ignora con un aviso, en vez de tumbar la compilación entera.
 * - Sin clave válida, las versiones de prueba de Vercel derivan una de DATABASE_URL, que ya es secreta:
 *   quien la tenga controla igualmente las sesiones. Producción no lo hace: las cuentas quedan
 *   desactivadas hasta configurar BETTER_AUTH_SECRET.
 */
export function resolveAuthSecret(input: { secret?: string; vercelEnv?: string; databaseUrl?: string }): string | undefined {
  const secret = input.secret?.trim();
  if (secret && secret.length >= AUTH_SECRET_MIN_LENGTH) return secret;
  if (secret) console.error(`[auth] BETTER_AUTH_SECRET tiene ${secret.length} caracteres y necesita al menos ${AUTH_SECRET_MIN_LENGTH}: se ignora.`);
  if (input.vercelEnv === "preview" && input.databaseUrl) {
    return createHmac("sha256", input.databaseUrl).update("ac-project:better-auth:preview").digest("base64");
  }
  return undefined;
}
