import "server-only";
import { headers } from "next/headers";
import { db } from "@/db/client";
import { auditLogs } from "@/db/schema";
import type { Role } from "@/domain/permissions";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

export type AuditEntry = {
  actor: { id: string; role: Role } | null;
  /** "<entidad>.<verbo>", p. ej. "product.update", "order.status_change", "user.role_change". */
  action: string;
  entityType: string;
  entityId?: string | number | null;
  before?: unknown;
  after?: unknown;
  metadata?: unknown;
};

/** Registra una acción de admin o soporte en audit_logs (solo inserción). Acepta la transacción en curso. */
export async function audit(entry: AuditEntry, tx: Tx | typeof db = db): Promise<void> {
  let ipAddress: string | null = null;
  let userAgent: string | null = null;
  try {
    const h = await headers();
    ipAddress = h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null;
    userAgent = h.get("user-agent");
  } catch {
    // fuera de una petición (tareas programadas): sin IP ni navegador
  }
  await tx.insert(auditLogs).values({
    actorId: entry.actor?.id ?? null,
    actorRole: entry.actor?.role ?? null,
    action: entry.action,
    entityType: entry.entityType,
    entityId: entry.entityId == null ? null : String(entry.entityId),
    before: entry.before ?? null,
    after: entry.after ?? null,
    metadata: entry.metadata ?? null,
    ipAddress,
    userAgent,
  });
}
