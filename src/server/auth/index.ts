import "server-only";
import { APIError } from "better-auth/api";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { z } from "zod";
import { hasPermission, parseRoles, type Permission, type Role } from "@/domain/permissions";
import { env } from "@/lib/env";
import { auth } from "./config";

/**
 * Better Auth se niega a arrancar en producción sin BETTER_AUTH_SECRET. Sin él, la parte pública
 * de la tienda (catálogo, carrito) debe seguir funcionando: se comporta como si nadie hubiera
 * iniciado sesión y las páginas de cuenta llevan a /entrar.
 */
export const authConfigured = Boolean(env.BETTER_AUTH_SECRET) || process.env.NODE_ENV !== "production";
let warnedMissingSecret = false;

/**
 * Funciones de autenticación para Server Components y Server Actions.
 * Devuelven mensajes en español listos para mostrar; nunca filtran si un email existe o no
 * (salvo en el registro, que es inevitable).
 */

export type CurrentUser = {
  id: string;
  email: string;
  name: string;
  role: Role;
  roles: Role[];
  emailVerified: boolean;
  phone: string | null;
  documentType: string | null;
  documentNumber: string | null;
};

export type AuthResult = { ok: true } | { ok: false; error: string; code?: string };

const ROLE_PRIORITY: Role[] = ["admin", "support", "customer"];

/** Usuario de la sesión actual, o null. Se deduplica por petición. */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  if (!authConfigured) {
    if (!warnedMissingSecret) console.error("[auth] Falta BETTER_AUTH_SECRET: las cuentas están desactivadas.");
    warnedMissingSecret = true;
    return null;
  }
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return null;
  const u = session.user as typeof session.user & { role?: string | null; phone?: string | null; documentType?: string | null; documentNumber?: string | null; banned?: boolean | null };
  if (u.banned) return null;
  const roles = parseRoles(u.role);
  return {
    id: u.id,
    email: u.email,
    name: u.name,
    role: ROLE_PRIORITY.find((r) => roles.includes(r)) ?? "customer",
    roles,
    emailVerified: u.emailVerified,
    phone: u.phone ?? null,
    documentType: u.documentType ?? null,
    documentNumber: u.documentNumber ?? null,
  };
});

/** Página o acción que exige sesión. Sin sesión, lleva a /entrar y vuelve después. */
export async function requireUser(returnTo?: string): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect(returnTo ? `/entrar?volver=${encodeURIComponent(returnTo)}` : "/entrar");
  return user;
}

/**
 * Exige un permiso concreto. Sin sesión lleva a /entrar; sin permiso responde 404
 * (no revelamos que existe un panel de gestión).
 */
export async function requirePermission(permission: Permission): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/entrar");
  if (!user.roles.some((r) => hasPermission(r, permission))) notFound();
  return user;
}

/** Igual que requirePermission pero sin redirigir: para comprobar dentro de un servicio. */
export function can(user: CurrentUser | null, permission: Permission): boolean {
  return !!user && user.roles.some((r) => hasPermission(r, permission));
}

/** Exige uno de los roles indicados (p. ej. requireRole("admin") o requireRole("admin", "support")). */
export async function requireRole(...allowed: Role[]): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/entrar");
  if (!user.roles.some((r) => allowed.includes(r))) notFound();
  return user;
}

// --- Acciones de cuenta (para llamar desde Server Actions) ---

const MESSAGES: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: "Correo o contraseña incorrectos.",
  EMAIL_NOT_VERIFIED: "Confirma tu correo antes de entrar. Te enviamos un enlace nuevo.",
  USER_ALREADY_EXISTS: "Ya existe una cuenta con ese correo. ¿Quieres entrar o recuperar la contraseña?",
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: "Ya existe una cuenta con ese correo. ¿Quieres entrar o recuperar la contraseña?",
  PASSWORD_TOO_SHORT: "La contraseña debe tener al menos 8 caracteres.",
  PASSWORD_TOO_LONG: "La contraseña es demasiado larga.",
  INVALID_EMAIL: "El correo no es válido.",
  INVALID_TOKEN: "El enlace no es válido o ya se usó. Pide uno nuevo.",
  TOKEN_EXPIRED: "El enlace caducó. Pide uno nuevo.",
  BANNED_USER: "Tu cuenta está suspendida. Escríbenos si crees que es un error.",
  TOO_MANY_REQUESTS: "Demasiados intentos. Espera un minuto y vuelve a probar.",
};

function toResult(error: unknown): AuthResult {
  if (!authConfigured) {
    return { ok: false, code: "AUTH_NOT_CONFIGURED", error: "Las cuentas de cliente todavía no están activadas. Inténtalo más tarde." };
  }
  if (error instanceof APIError) {
    const code = (error.body as { code?: string } | undefined)?.code ?? (error.status === 429 ? "TOO_MANY_REQUESTS" : undefined);
    return { ok: false, code, error: (code && MESSAGES[code]) || "No pudimos completar la operación. Inténtalo de nuevo." };
  }
  throw error;
}

export const signUpSchema = z.object({
  name: z.string().trim().min(2, "Escribe tu nombre.").max(120),
  email: z.email("El correo no es válido.").trim().toLowerCase(),
  password: z.string().min(8, "La contraseña debe tener al menos 8 caracteres.").max(128),
  phone: z.string().trim().max(20).optional(),
});

/** Crea la cuenta y envía el email de confirmación. No inicia sesión hasta confirmar el correo. */
export async function signUp(input: z.input<typeof signUpSchema>): Promise<AuthResult> {
  const parsed = signUpSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  try {
    await auth.api.signUpEmail({
      body: { ...parsed.data, phone: parsed.data.phone || undefined, callbackURL: "/cuenta?bienvenida=1" },
      headers: await headers(),
    });
    return { ok: true };
  } catch (error) {
    return toResult(error);
  }
}

export async function signIn(input: { email: string; password: string; rememberMe?: boolean }): Promise<AuthResult> {
  const email = z.email().safeParse(input.email.trim().toLowerCase());
  if (!email.success || !input.password) return { ok: false, error: MESSAGES.INVALID_EMAIL_OR_PASSWORD };
  try {
    await auth.api.signInEmail({
      body: { email: email.data, password: input.password, rememberMe: input.rememberMe ?? true, callbackURL: "/cuenta" },
      headers: await headers(),
    });
    return { ok: true };
  } catch (error) {
    return toResult(error);
  }
}

export async function signOut(): Promise<void> {
  await auth.api.signOut({ headers: await headers() });
}

/** Siempre responde ok (no revela si el correo existe). */
export async function requestPasswordReset(email: string): Promise<AuthResult> {
  const parsed = z.email().safeParse(email.trim().toLowerCase());
  if (!parsed.success) return { ok: false, error: MESSAGES.INVALID_EMAIL };
  try {
    await auth.api.requestPasswordReset({ body: { email: parsed.data, redirectTo: "/restablecer" }, headers: await headers() });
  } catch (error) {
    const result = toResult(error);
    if (result.ok === false && result.code === "TOO_MANY_REQUESTS") return result;
  }
  return { ok: true };
}

export async function resetPassword(input: { token: string; password: string }): Promise<AuthResult> {
  if (input.password.length < 8) return { ok: false, error: MESSAGES.PASSWORD_TOO_SHORT };
  try {
    await auth.api.resetPassword({ body: { token: input.token, newPassword: input.password }, headers: await headers() });
    return { ok: true };
  } catch (error) {
    return toResult(error);
  }
}

export async function resendVerificationEmail(email: string): Promise<AuthResult> {
  const parsed = z.email().safeParse(email.trim().toLowerCase());
  if (!parsed.success) return { ok: false, error: MESSAGES.INVALID_EMAIL };
  try {
    await auth.api.sendVerificationEmail({ body: { email: parsed.data, callbackURL: "/cuenta" }, headers: await headers() });
  } catch {
    // Igual que en recuperar contraseña: no revelamos si la cuenta existe o ya está verificada.
  }
  return { ok: true };
}

export async function changePassword(input: { currentPassword: string; newPassword: string }): Promise<AuthResult> {
  if (input.newPassword.length < 8) return { ok: false, error: MESSAGES.PASSWORD_TOO_SHORT };
  try {
    await auth.api.changePassword({ body: { ...input, revokeOtherSessions: true }, headers: await headers() });
    return { ok: true };
  } catch (error) {
    const r = toResult(error);
    return r.ok === false && r.code === "INVALID_PASSWORD" ? { ok: false, error: "La contraseña actual no es correcta." } : r;
  }
}
