import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { admin } from "better-auth/plugins";
import { createAccessControl } from "better-auth/plugins/access";
import { adminAc, defaultStatements } from "better-auth/plugins/admin/access";
import { db } from "@/db/client";
import * as schema from "@/db/schema";
import { statements } from "@/domain/permissions";
import { appUrl, emailEnabled, env } from "@/lib/env";
import { sendEmail } from "@/server/email/send";
import * as templates from "@/server/email/templates";

/**
 * Autenticación con Better Auth (https://better-auth.com), sesiones en PostgreSQL vía Drizzle.
 *
 * - Registro obligatorio con email y contraseña; hay que confirmar el correo antes de entrar.
 * - Roles customer | support | admin (plugin admin). El rol por defecto es customer.
 * - Los permisos de la tienda viven en src/domain/permissions.ts; aquí se registran también para
 *   que las rutas del plugin admin (listar usuarios, banear, cambiar rol) los respeten.
 */

const ac = createAccessControl({ ...defaultStatements, ...statements });

export const roles = {
  customer: ac.newRole({ user: [], session: [] }),
  support: ac.newRole({
    user: ["list", "get"],
    order: ["read", "update_status"],
    customer: ["read"],
    ticket: ["read", "reply", "assign", "update_status"],
  }),
  admin: ac.newRole({
    ...adminAc.statements,
    product: [...statements.product],
    order: [...statements.order],
    customer: [...statements.customer],
    ticket: [...statements.ticket],
    metrics: [...statements.metrics],
  }),
};

export const auth = betterAuth({
  appName: "A/C Project",
  baseURL: appUrl,
  // Durante `next build` no hay peticiones: un secreto provisional evita el error de "default secret".
  // En ejecución, sin BETTER_AUTH_SECRET Better Auth se niega a arrancar en producción (es lo correcto).
  secret: env.BETTER_AUTH_SECRET ?? (process.env.NEXT_PHASE === "phase-production-build" ? "build-only-placeholder-secret-not-used-at-runtime" : undefined),
  // En Vercel la misma versión responde también en su URL única de despliegue.
  trustedOrigins: [appUrl, ...(process.env.VERCEL_URL ? [`https://${process.env.VERCEL_URL}`] : [])],
  database: drizzleAdapter(db, { provider: "pg", usePlural: true, schema }),
  user: {
    additionalFields: {
      phone: { type: "string", required: false },
      // Cédula/RUC: los guarda updateProfile tras validarlos, no la API pública de Better Auth.
      documentType: { type: "string", required: false, input: false },
      documentNumber: { type: "string", required: false, input: false },
    },
  },
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: emailEnabled,
    minPasswordLength: 8,
    revokeSessionsOnPasswordReset: true,
    resetPasswordTokenExpiresIn: 60 * 60,
    sendResetPassword: async ({ user, url }) => {
      await sendEmail(user.email, templates.resetPassword({ name: user.name, url }), { template: "reset_password", userId: user.id });
    },
  },
  emailVerification: {
    sendOnSignUp: emailEnabled,
    sendOnSignIn: emailEnabled,
    autoSignInAfterVerification: true,
    expiresIn: 60 * 60 * 24,
    sendVerificationEmail: async ({ user, url }) => {
      await sendEmail(user.email, templates.verifyEmail({ name: user.name, url }), { template: "verify_email", userId: user.id });
    },
  },
  // Sin email configurado no hay forma de confirmar el correo: la cuenta nace confirmada.
  databaseHooks: emailEnabled
    ? undefined
    : { user: { create: { before: async (user) => ({ data: { ...user, emailVerified: true } }) } } },
  session: {
    expiresIn: 60 * 60 * 24 * 30, // 30 días
    updateAge: 60 * 60 * 24, // renueva una vez al día
    cookieCache: { enabled: true, maxAge: 5 * 60 },
  },
  rateLimit: {
    enabled: process.env.NODE_ENV === "production",
    storage: "database", // en Vercel cada instancia tiene su memoria: el límite tiene que ser compartido
    window: 60,
    max: 100,
    customRules: {
      "/sign-in/email": { window: 60, max: 5 },
      "/sign-up/email": { window: 60, max: 3 },
      "/request-password-reset": { window: 60, max: 3 },
    },
  },
  plugins: [
    admin({
      ac,
      roles,
      defaultRole: "customer",
      adminRoles: ["admin"],
      bannedUserMessage: "Tu cuenta está suspendida. Escríbenos si crees que es un error.",
    }),
    nextCookies(), // siempre el último: pone las cookies cuando se llama desde Server Actions
  ],
});

export type Session = typeof auth.$Infer.Session;
