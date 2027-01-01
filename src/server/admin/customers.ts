import "server-only";
import { APIError } from "better-auth/api";
import { and, count, desc, eq, ilike, or, sql } from "drizzle-orm";
import { headers } from "next/headers";
import { db } from "@/db/client";
import { orders, supportTickets, users } from "@/db/schema";
import { isRole, type Role } from "@/domain/permissions";
import { requirePermission } from "@/server/auth";
import { auth } from "@/server/auth/config";
import { audit } from "@/server/audit";
import type { AdminResult } from "./products";

const PAGE_SIZE = 25;

/** Gasto: suma de pedidos pagados (no cuenta pendientes, cancelados ni reembolsados). */
const spentSql = sql<number>`coalesce(sum(${orders.totalCents}) filter (where ${orders.paymentStatus} in ('paid','partially_refunded')), 0)::int`;

export async function listCustomers(input: { q?: string; role?: Role; banned?: boolean; page?: number } = {}) {
  await requirePermission("customer:read");
  const page = Math.max(1, input.page ?? 1);
  const q = input.q?.trim();
  const where = and(
    input.role ? eq(users.role, input.role) : undefined,
    input.banned !== undefined ? eq(users.banned, input.banned) : undefined,
    q ? or(ilike(users.name, `%${q}%`), ilike(users.email, `%${q}%`), ilike(users.phone, `%${q}%`), eq(users.documentNumber, q)) : undefined,
  );

  const [rows, [{ total }]] = await Promise.all([
    db
      .select({
        id: users.id,
        name: users.name,
        email: users.email,
        phone: users.phone,
        role: users.role,
        banned: users.banned,
        emailVerified: users.emailVerified,
        createdAt: users.createdAt,
        orderCount: sql<number>`count(${orders.id})::int`,
        spentCents: spentSql,
        lastOrderAt: sql<Date | null>`max(${orders.placedAt})`,
      })
      .from(users)
      .leftJoin(orders, eq(orders.userId, users.id))
      .where(where)
      .groupBy(users.id)
      .orderBy(desc(users.createdAt))
      .limit(PAGE_SIZE)
      .offset((page - 1) * PAGE_SIZE),
    db.select({ total: count() }).from(users).where(where),
  ]);
  return { page, pageSize: PAGE_SIZE, total, items: rows };
}

export async function getCustomer(id: string) {
  await requirePermission("customer:read");
  const user = await db.query.users.findFirst({
    where: eq(users.id, id),
    with: {
      addresses: true,
      orders: { orderBy: (o, { desc }) => [desc(o.placedAt)], limit: 50, columns: { id: true, number: true, status: true, paymentStatus: true, totalCents: true, placedAt: true } },
      tickets: { orderBy: (t, { desc }) => [desc(t.lastMessageAt)], limit: 50, columns: { id: true, number: true, subject: true, status: true, lastMessageAt: true } },
      sessions: { orderBy: (s, { desc }) => [desc(s.updatedAt)], limit: 5, columns: { createdAt: true, updatedAt: true, ipAddress: true, userAgent: true } },
    },
  });
  if (!user) return null;
  const [stats] = await db
    .select({ orderCount: sql<number>`count(*)::int`, spentCents: spentSql })
    .from(orders)
    .where(eq(orders.userId, id));
  const [{ openTickets }] = await db
    .select({ openTickets: count() })
    .from(supportTickets)
    .where(and(eq(supportTickets.userId, id), sql`${supportTickets.status} not in ('resolved','closed')`));
  return { ...user, stats: { ...stats, openTickets } };
}

function apiError(error: unknown): { ok: false; error: string } {
  if (error instanceof APIError) return { ok: false, error: error.message || "No se pudo completar la acción." };
  throw error;
}

/** Cambia el rol (cliente, soporte, administrador). Solo admin. No puedes quitarte el rol a ti mismo. */
export async function setUserRole(userId: string, role: string): Promise<AdminResult> {
  const actor = await requirePermission("customer:set_role");
  if (!isRole(role)) return { ok: false, error: "Rol no válido." };
  if (userId === actor.id && role !== "admin") return { ok: false, error: "No puedes quitarte el rol de administrador a ti mismo." };
  const before = await db.query.users.findFirst({ where: eq(users.id, userId), columns: { role: true, email: true } });
  if (!before) return { ok: false, error: "El usuario ya no existe." };
  try {
    await auth.api.setRole({ body: { userId, role }, headers: await headers() });
  } catch (error) {
    return apiError(error);
  }
  await audit({ actor: { id: actor.id, role: actor.role }, action: "user.role_change", entityType: "user", entityId: userId, before: { role: before.role }, after: { role } });
  return { ok: true, data: undefined };
}

/** Suspende una cuenta: cierra sus sesiones y no puede volver a entrar. */
export async function banUser(userId: string, reason: string, days?: number): Promise<AdminResult> {
  const actor = await requirePermission("customer:ban");
  if (userId === actor.id) return { ok: false, error: "No puedes suspender tu propia cuenta." };
  try {
    await auth.api.banUser({
      body: { userId, banReason: reason.trim() || undefined, banExpiresIn: days ? days * 86_400 : undefined },
      headers: await headers(),
    });
  } catch (error) {
    return apiError(error);
  }
  await audit({ actor: { id: actor.id, role: actor.role }, action: "user.ban", entityType: "user", entityId: userId, after: { reason, days } });
  return { ok: true, data: undefined };
}

export async function unbanUser(userId: string): Promise<AdminResult> {
  const actor = await requirePermission("customer:ban");
  try {
    await auth.api.unbanUser({ body: { userId }, headers: await headers() });
  } catch (error) {
    return apiError(error);
  }
  await audit({ actor: { id: actor.id, role: actor.role }, action: "user.unban", entityType: "user", entityId: userId });
  return { ok: true, data: undefined };
}

/** Lista del equipo (soporte y admin), p. ej. para asignar tickets. */
export async function listStaff() {
  await requirePermission("ticket:assign");
  return db.query.users.findMany({
    where: sql`${users.role} in ('support','admin') and ${users.banned} = false`,
    columns: { id: true, name: true, email: true, role: true },
    orderBy: (u, { asc }) => [asc(u.name)],
  });
}
