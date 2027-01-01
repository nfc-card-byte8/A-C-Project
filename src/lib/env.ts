import { z } from "zod";
import { AUTH_SECRET_MIN_LENGTH, resolveAuthSecret } from "./auth-secret";

/**
 * Variables de entorno. Solo DATABASE_URL es obligatoria para arrancar; el resto tiene
 * valores por defecto de desarrollo o desactiva la integración si falta (emails a consola,
 * Payphone no disponible), para que la tienda funcione en local y en CI sin cuentas externas.
 */
const schema = z.object({
  DATABASE_URL: z.url(),
  /** URL pública de la tienda, p. ej. https://acproject.ec. En Vercel se deduce de VERCEL_URL. */
  APP_URL: z.url().optional(),
  /** Secreto de Better Auth (mín. 32 caracteres). Obligatorio en producción; ver auth-secret.ts. */
  BETTER_AUTH_SECRET: z.string().min(AUTH_SECRET_MIN_LENGTH).optional(),
  /** Emails (Resend). Sin clave, los emails se escriben en la consola del servidor. */
  RESEND_API_KEY: z.string().optional(),
  EMAIL_FROM: z.string().default("A/C Project <tienda@example.com>"),
  /** Correo que recibe avisos internos (pedido nuevo, ticket nuevo). */
  STAFF_NOTIFICATIONS_EMAIL: z.email().optional(),
  /** Payphone (Botón de pagos). Sin token, el pago con tarjeta no se ofrece. */
  PAYPHONE_TOKEN: z.string().optional(),
  PAYPHONE_STORE_ID: z.string().optional(),
  /** WhatsApp de administración que recibe los pedidos: formato internacional, solo dígitos. */
  WHATSAPP_ORDERS_NUMBER: z.string().regex(/^\d{10,15}$/).default("593983500323"),
  /** Datos para pago por transferencia, en una línea cada uno separados por "|". */
  BANK_TRANSFER_INSTRUCTIONS: z.string().optional(),
  /** Secreto para las tareas programadas (Vercel Cron envía Authorization: Bearer <CRON_SECRET>). */
  CRON_SECRET: z.string().optional(),
});

const empty = (v: string | undefined) => (v === "" ? undefined : v);

/**
 * URL de la tienda en Vercel: en producción el dominio de producción; en las versiones de prueba
 * la URL fija de la rama, para que el login, los emails y el retorno de Payphone vuelvan a la misma versión.
 */
function vercelUrl(): string | undefined {
  const host =
    process.env.VERCEL_ENV === "production"
      ? process.env.VERCEL_PROJECT_PRODUCTION_URL
      : (process.env.VERCEL_BRANCH_URL ?? process.env.VERCEL_URL);
  return host ? `https://${host}` : undefined;
}

export const env = schema.parse({
  DATABASE_URL: process.env.DATABASE_URL,
  APP_URL: empty(process.env.APP_URL) ?? vercelUrl(),
  BETTER_AUTH_SECRET: resolveAuthSecret({
    secret: process.env.BETTER_AUTH_SECRET,
    vercelEnv: process.env.VERCEL_ENV,
    databaseUrl: process.env.DATABASE_URL,
  }),
  RESEND_API_KEY: empty(process.env.RESEND_API_KEY),
  EMAIL_FROM: empty(process.env.EMAIL_FROM),
  STAFF_NOTIFICATIONS_EMAIL: empty(process.env.STAFF_NOTIFICATIONS_EMAIL),
  PAYPHONE_TOKEN: empty(process.env.PAYPHONE_TOKEN),
  PAYPHONE_STORE_ID: empty(process.env.PAYPHONE_STORE_ID),
  WHATSAPP_ORDERS_NUMBER: empty(process.env.WHATSAPP_ORDERS_NUMBER),
  BANK_TRANSFER_INSTRUCTIONS: empty(process.env.BANK_TRANSFER_INSTRUCTIONS),
  CRON_SECRET: empty(process.env.CRON_SECRET),
});

/**
 * Sin proveedor de email no se puede confirmar el correo: mientras falte RESEND_API_KEY
 * (versión de prueba) la cuenta queda activa al registrarse. Con la clave, la confirmación es obligatoria.
 */
export const emailEnabled = Boolean(env.RESEND_API_KEY);

export const appUrl = (env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
