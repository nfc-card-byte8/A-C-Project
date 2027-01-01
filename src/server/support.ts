import "server-only";
import { and, count, desc, eq, ilike, inArray, isNull, or, sql, type SQL } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/client";
import { orders, supportTickets, ticketMessages, users } from "@/db/schema";
import { isStaff } from "@/domain/permissions";
import {
  initialPriority,
  isActive,
  statusAfterMessage,
  TICKET_CATEGORIES,
  TICKET_CATEGORY_LABEL,
  TICKET_PRIORITIES,
  TICKET_STATUS_LABEL,
  TICKET_STATUSES,
  type TicketPriority,
  type TicketStatus,
} from "@/domain/support";
import { appUrl } from "@/lib/env";
import { can, type CurrentUser, requirePermission, requireUser } from "@/server/auth";
import { audit } from "@/server/audit";
import { notifyStaff, sendEmail } from "@/server/email/send";
import * as templates from "@/server/email/templates";

/**
 * Soporte técnico: el cliente abre consultas (opcionalmente sobre un pedido) y el equipo de soporte
 * responde desde su panel. Las notas internas nunca se muestran al cliente.
 */

export type SupportResult<T = undefined> = { ok: true; data: T } | { ok: false; error: string };

const PAGE_SIZE = 25;
const message = z.string().trim().min(2, "Escribe tu mensaje.").max(5000, "El mensaje es demasiado largo.");

// ─────────────────────────── Cliente ───────────────────────────

export const createTicketSchema = z.object({
  subject: z.string().trim().min(3, "Escribe un asunto.").max(150),
  message,
  category: z.enum(TICKET_CATEGORIES).default("other"),
  orderNumber: z.coerce.number().int().positive().optional(),
});

export async function createTicket(input: z.input<typeof createTicketSchema>): Promise<SupportResult<{ number: number }>> {
  const user = await requireUser("/cuenta/soporte");
  const parsed = createTicketSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const d = parsed.data;

  let orderId: string | null = null;
  if (d.orderNumber) {
    const order = await db.query.orders.findFirst({ where: and(eq(orders.number, d.orderNumber), eq(orders.userId, user.id)), columns: { id: true } });
    if (!order) return { ok: false, error: "No encontramos ese pedido en tu cuenta." };
    orderId = order.id;
  }

  // Freno anti-spam: como mucho 5 consultas abiertas a la vez.
  const [{ open }] = await db
    .select({ open: count() })
    .from(supportTickets)
    .where(and(eq(supportTickets.userId, user.id), inArray(supportTickets.status, ["open", "waiting_support", "waiting_customer"])));
  if (open >= 5) return { ok: false, error: "Tienes varias consultas abiertas. Responde en ellas y te atenderemos enseguida." };

  const ticket = await db.transaction(async (tx) => {
    const [t] = await tx
      .insert(supportTickets)
      .values({ userId: user.id, orderId, subject: d.subject, category: d.category, priority: initialPriority(d.category), status: "open" })
      .returning({ id: supportTickets.id, number: supportTickets.number });
    await tx.insert(ticketMessages).values({ ticketId: t.id, authorId: user.id, body: d.message });
    return t;
  });

  await notifyStaff(
    templates.staffNotice({
      title: `Consulta nueva #${ticket.number}: ${d.subject}`,
      lines: [`Cliente: ${user.name} <${user.email}>`, `Tema: ${TICKET_CATEGORY_LABEL[d.category]}`, d.orderNumber ? `Pedido #${d.orderNumber}` : "", d.message.slice(0, 500)].filter(Boolean),
      url: `${appUrl}/soporte/tickets/${ticket.id}`,
    }),
    { userId: user.id, orderId },
  );
  return { ok: true, data: { number: ticket.number } };
}

export async function listMyTickets() {
  const user = await requireUser("/cuenta/soporte");
  const rows = await db.query.supportTickets.findMany({
    where: eq(supportTickets.userId, user.id),
    orderBy: [desc(supportTickets.lastMessageAt)],
    with: { order: { columns: { number: true } } },
  });
  return rows.map((t) => ({
    number: t.number,
    subject: t.subject,
    category: t.category,
    categoryLabel: TICKET_CATEGORY_LABEL[t.category],
    status: t.status,
    statusLabel: TICKET_STATUS_LABEL[t.status],
    orderNumber: t.order?.number ?? null,
    lastMessageAt: t.lastMessageAt,
    createdAt: t.createdAt,
    needsReply: t.status === "waiting_customer",
  }));
}

export async function getMyTicket(number: number) {
  const user = await requireUser(`/cuenta/soporte/${number}`);
  if (!Number.isInteger(number)) return null;
  const ticket = await db.query.supportTickets.findFirst({
    where: and(eq(supportTickets.number, number), eq(supportTickets.userId, user.id)),
    with: {
      order: { columns: { number: true } },
      messages: {
        where: eq(ticketMessages.isInternal, false),
        orderBy: (m, { asc }) => [asc(m.createdAt)],
        with: { author: { columns: { id: true, name: true, role: true } } },
      },
    },
  });
  if (!ticket) return null;
  return {
    id: ticket.id,
    number: ticket.number,
    subject: ticket.subject,
    category: ticket.category,
    categoryLabel: TICKET_CATEGORY_LABEL[ticket.category],
    status: ticket.status,
    statusLabel: TICKET_STATUS_LABEL[ticket.status],
    orderNumber: ticket.order?.number ?? null,
    createdAt: ticket.createdAt,
    canReply: ticket.status !== "closed",
    messages: ticket.messages.map((m) => ({
      id: m.id,
      body: m.body,
      attachments: m.attachments,
      createdAt: m.createdAt,
      fromCustomer: m.authorId === user.id,
      // Al cliente le mostramos "Soporte A/C Project" con el nombre de pila del agente.
      authorName: m.authorId === user.id ? user.name : m.author ? `${m.author.name.split(" ")[0]} · Soporte` : "A/C Project",
    })),
  };
}

export async function closeMyTicket(number: number): Promise<SupportResult> {
  const user = await requireUser();
  const [row] = await db
    .update(supportTickets)
    .set({ status: "closed", closedAt: new Date() })
    .where(and(eq(supportTickets.number, number), eq(supportTickets.userId, user.id)))
    .returning({ id: supportTickets.id });
  return row ? { ok: true, data: undefined } : { ok: false, error: "No encontramos esa consulta." };
}

// ─────────────────────────── Respuestas (cliente y equipo) ───────────────────────────

/**
 * Añade un mensaje a un ticket.
 * - Cliente: solo en sus tickets; reabre uno resuelto. Avisa al agente asignado (o al buzón del equipo).
 * - Equipo (permiso ticket:reply): en cualquiera; con internal=true es una nota que el cliente no ve.
 *   Si no tenía agente, se lo asigna quien responde. Avisa al cliente por email.
 */
export async function replyToTicket(ticketId: string, body: string, opts: { internal?: boolean } = {}): Promise<SupportResult> {
  const user = await requireUser();
  const parsed = message.safeParse(body);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };

  const ticket = await db.query.supportTickets.findFirst({ where: eq(supportTickets.id, ticketId), with: { user: { columns: { id: true, name: true, email: true } } } });
  if (!ticket) return { ok: false, error: "No encontramos esa consulta." };

  const asStaff = isStaff(user.role) && can(user, "ticket:reply");
  if (!asStaff && ticket.userId !== user.id) return { ok: false, error: "No encontramos esa consulta." };
  const internal = asStaff && !!opts.internal;

  let nextStatus: TicketStatus;
  try {
    nextStatus = statusAfterMessage(ticket.status, asStaff && ticket.userId !== user.id ? "staff" : "customer", internal);
  } catch {
    return { ok: false, error: "Esta consulta está cerrada. Abre una nueva si necesitas algo más." };
  }

  await db.transaction(async (tx) => {
    await tx.insert(ticketMessages).values({ ticketId, authorId: user.id, body: parsed.data, isInternal: internal });
    await tx
      .update(supportTickets)
      .set({
        status: nextStatus,
        lastMessageAt: new Date(),
        ...(nextStatus === "waiting_support" ? { resolvedAt: null } : {}),
        ...(asStaff && !ticket.assignedTo && !internal ? { assignedTo: user.id } : {}),
      })
      .where(eq(supportTickets.id, ticketId));
  });

  if (internal) return { ok: true, data: undefined };

  if (asStaff && ticket.userId !== user.id) {
    await sendEmail(
      ticket.user.email,
      templates.ticketReply({ number: ticket.number, customerName: ticket.user.name, subject: ticket.subject, message: parsed.data, url: `${appUrl}/cuenta/soporte/${ticket.number}` }),
      { template: "ticket_reply", userId: ticket.userId, orderId: ticket.orderId },
    );
  } else {
    const agent = ticket.assignedTo ? await db.query.users.findFirst({ where: eq(users.id, ticket.assignedTo), columns: { email: true } }) : null;
    const notice = templates.staffNotice({
      title: `Respuesta del cliente en #${ticket.number}: ${ticket.subject}`,
      lines: [`${ticket.user.name} escribió:`, parsed.data.slice(0, 500)],
      url: `${appUrl}/soporte/tickets/${ticket.id}`,
    });
    if (agent) await sendEmail(agent.email, notice, { template: "staff_ticket_reply", userId: ticket.assignedTo });
    else await notifyStaff(notice);
  }
  return { ok: true, data: undefined };
}

/** Atajo para el cliente: responder por número de ticket. */
export async function replyToMyTicket(number: number, body: string): Promise<SupportResult> {
  const user = await requireUser();
  const ticket = await db.query.supportTickets.findFirst({ where: and(eq(supportTickets.number, number), eq(supportTickets.userId, user.id)), columns: { id: true } });
  if (!ticket) return { ok: false, error: "No encontramos esa consulta." };
  return replyToTicket(ticket.id, body);
}

// ─────────────────────────── Panel de soporte ───────────────────────────

export type TicketFilters = {
  status?: TicketStatus | "active";
  priority?: TicketPriority;
  /** "me" = asignados a mí; "unassigned" = sin asignar; o el id de un agente. */
  assignedTo?: string;
  q?: string;
  page?: number;
};

export async function listTickets(filters: TicketFilters = {}) {
  const user = await requirePermission("ticket:read");
  const page = Math.max(1, filters.page ?? 1);
  const q = filters.q?.trim().replace(/^#/, "");

  const conditions: (SQL | undefined)[] = [
    filters.status === "active"
      ? inArray(supportTickets.status, ["open", "waiting_support", "waiting_customer"])
      : filters.status
        ? eq(supportTickets.status, filters.status)
        : undefined,
    filters.priority ? eq(supportTickets.priority, filters.priority) : undefined,
    filters.assignedTo === "me"
      ? eq(supportTickets.assignedTo, user.id)
      : filters.assignedTo === "unassigned"
        ? isNull(supportTickets.assignedTo)
        : filters.assignedTo
          ? eq(supportTickets.assignedTo, filters.assignedTo)
          : undefined,
  ];
  if (q) {
    conditions.push(
      /^\d+$/.test(q)
        ? eq(supportTickets.number, Number(q))
        : or(ilike(supportTickets.subject, `%${q}%`), inArray(supportTickets.userId, db.select({ id: users.id }).from(users).where(or(ilike(users.email, `%${q}%`), ilike(users.name, `%${q}%`))))),
    );
  }
  const where = and(...conditions);

  // Cola: primero lo que espera al equipo, por prioridad, y lo más antiguo antes.
  const priorityOrder = sql`case ${supportTickets.priority} when 'urgent' then 0 when 'high' then 1 when 'normal' then 2 else 3 end`;
  const statusOrder = sql`case ${supportTickets.status} when 'open' then 0 when 'waiting_support' then 1 when 'waiting_customer' then 2 when 'resolved' then 3 else 4 end`;

  const [rows, [{ total }], counts] = await Promise.all([
    db.query.supportTickets.findMany({
      where,
      orderBy: [statusOrder, priorityOrder, supportTickets.lastMessageAt],
      limit: PAGE_SIZE,
      offset: (page - 1) * PAGE_SIZE,
      with: {
        user: { columns: { id: true, name: true, email: true } },
        assignee: { columns: { id: true, name: true } },
        order: { columns: { id: true, number: true } },
      },
    }),
    db.select({ total: count() }).from(supportTickets).where(where),
    db.select({ status: supportTickets.status, n: count() }).from(supportTickets).groupBy(supportTickets.status),
  ]);

  return {
    page,
    pageSize: PAGE_SIZE,
    total,
    countsByStatus: Object.fromEntries(TICKET_STATUSES.map((s) => [s, counts.find((c) => c.status === s)?.n ?? 0])) as Record<TicketStatus, number>,
    items: rows.map((t) => ({
      id: t.id,
      number: t.number,
      subject: t.subject,
      category: t.category,
      categoryLabel: TICKET_CATEGORY_LABEL[t.category],
      priority: t.priority,
      status: t.status,
      statusLabel: TICKET_STATUS_LABEL[t.status],
      customer: t.user,
      assignee: t.assignee,
      order: t.order,
      lastMessageAt: t.lastMessageAt,
      createdAt: t.createdAt,
    })),
  };
}

export async function getTicket(id: string) {
  await requirePermission("ticket:read");
  const ticket = await db.query.supportTickets.findFirst({
    where: eq(supportTickets.id, id),
    with: {
      user: { columns: { id: true, name: true, email: true, phone: true, createdAt: true } },
      assignee: { columns: { id: true, name: true } },
      order: { columns: { id: true, number: true, status: true, totalCents: true, placedAt: true } },
      messages: { orderBy: (m, { asc }) => [asc(m.createdAt)], with: { author: { columns: { id: true, name: true, role: true } } } },
    },
  });
  if (!ticket) return null;
  // Contexto para el agente: otros pedidos y consultas del cliente.
  const [recentOrders, otherTickets] = await Promise.all([
    db.query.orders.findMany({ where: eq(orders.userId, ticket.userId), orderBy: [desc(orders.placedAt)], limit: 5, columns: { id: true, number: true, status: true, totalCents: true, placedAt: true } }),
    db.query.supportTickets.findMany({
      where: and(eq(supportTickets.userId, ticket.userId), sql`${supportTickets.id} <> ${ticket.id}`),
      orderBy: [desc(supportTickets.lastMessageAt)],
      limit: 5,
      columns: { id: true, number: true, subject: true, status: true },
    }),
  ]);
  return {
    ...ticket,
    statusLabel: TICKET_STATUS_LABEL[ticket.status],
    categoryLabel: TICKET_CATEGORY_LABEL[ticket.category],
    isActive: isActive(ticket.status),
    recentOrders,
    otherTickets,
  };
}

async function updateTicket(actor: CurrentUser, id: string, values: Partial<typeof supportTickets.$inferInsert>, action: string): Promise<SupportResult> {
  const before = await db.query.supportTickets.findFirst({ where: eq(supportTickets.id, id), columns: { status: true, priority: true, assignedTo: true } });
  if (!before) return { ok: false, error: "No encontramos esa consulta." };
  await db.update(supportTickets).set(values).where(eq(supportTickets.id, id));
  await audit({ actor: { id: actor.id, role: actor.role }, action, entityType: "ticket", entityId: id, before, after: values });
  return { ok: true, data: undefined };
}

export async function setTicketStatus(id: string, status: TicketStatus): Promise<SupportResult> {
  const user = await requirePermission("ticket:update_status");
  if (!TICKET_STATUSES.includes(status)) return { ok: false, error: "Estado no válido." };
  const now = new Date();
  return updateTicket(
    user,
    id,
    { status, ...(status === "resolved" ? { resolvedAt: now } : {}), ...(status === "closed" ? { closedAt: now } : {}) },
    "ticket.status_change",
  );
}

export async function setTicketPriority(id: string, priority: TicketPriority): Promise<SupportResult> {
  const user = await requirePermission("ticket:update_status");
  if (!TICKET_PRIORITIES.includes(priority)) return { ok: false, error: "Prioridad no válida." };
  return updateTicket(user, id, { priority }, "ticket.priority_change");
}

/** Asigna el ticket a un agente (soporte o admin), o lo deja sin asignar con null. */
export async function assignTicket(id: string, agentId: string | null): Promise<SupportResult> {
  const user = await requirePermission("ticket:assign");
  if (agentId) {
    const agent = await db.query.users.findFirst({ where: eq(users.id, agentId), columns: { role: true, banned: true } });
    if (!agent || agent.banned || !isStaff(agent.role)) return { ok: false, error: "Solo se puede asignar a alguien del equipo." };
  }
  return updateTicket(user, id, { assignedTo: agentId }, "ticket.assign");
}

/** Resumen para la cabecera del panel de soporte. */
export async function getSupportSummary() {
  const user = await requirePermission("ticket:read");
  const [[waiting], [mine], [unassigned], [urgent]] = await Promise.all([
    db.select({ n: count() }).from(supportTickets).where(inArray(supportTickets.status, ["open", "waiting_support"])),
    db.select({ n: count() }).from(supportTickets).where(and(eq(supportTickets.assignedTo, user.id), inArray(supportTickets.status, ["open", "waiting_support"]))),
    db.select({ n: count() }).from(supportTickets).where(and(isNull(supportTickets.assignedTo), inArray(supportTickets.status, ["open", "waiting_support"]))),
    db.select({ n: count() }).from(supportTickets).where(and(eq(supportTickets.priority, "urgent"), inArray(supportTickets.status, ["open", "waiting_support", "waiting_customer"]))),
  ]);
  return { waiting: waiting.n, mine: mine.n, unassigned: unassigned.n, urgent: urgent.n };
}
