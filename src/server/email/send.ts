import "server-only";
import { eq } from "drizzle-orm";
import { Resend } from "resend";
import { db } from "@/db/client";
import { emailLog } from "@/db/schema";
import { env } from "@/lib/env";
import type { EmailContent } from "./templates";

const resend = env.RESEND_API_KEY ? new Resend(env.RESEND_API_KEY) : null;

type SendOptions = { template: string; userId?: string | null; orderId?: string | null };

/**
 * Envía un email transaccional y lo registra en email_log (el panel puede ver qué se envió y qué falló).
 * Nunca lanza: un fallo de email no debe romper un pedido ni un registro.
 * Sin RESEND_API_KEY, el email se escribe en la consola del servidor (desarrollo).
 */
export async function sendEmail(to: string, content: EmailContent, opts: SendOptions): Promise<boolean> {
  let logId: number | null = null;
  try {
    const [row] = await db
      .insert(emailLog)
      .values({ to, template: opts.template, subject: content.subject, status: "queued", userId: opts.userId ?? null, orderId: opts.orderId ?? null })
      .returning({ id: emailLog.id });
    logId = row.id;
  } catch (error) {
    console.error("[email] no se pudo registrar en email_log:", error);
  }

  const finish = async (status: "sent" | "failed", extra: { providerMessageId?: string; error?: string } = {}) => {
    if (logId === null) return;
    await db
      .update(emailLog)
      .set({ status, providerMessageId: extra.providerMessageId ?? null, error: extra.error ?? null })
      .where(eq(emailLog.id, logId))
      .catch(() => undefined);
  };

  if (!resend) {
    console.info(`[email:${opts.template}] → ${to}\n${content.subject}\n${content.text}`);
    const ok = process.env.NODE_ENV !== "production";
    await finish(ok ? "sent" : "failed", { error: ok ? undefined : "RESEND_API_KEY no configurada" });
    return ok;
  }

  try {
    const { data, error } = await resend.emails.send({
      from: env.EMAIL_FROM,
      to,
      subject: content.subject,
      html: content.html,
      text: content.text,
      tags: [{ name: "type", value: opts.template }],
    });
    if (error) {
      console.error(`[email:${opts.template}] Resend rechazó el envío a ${to}:`, error.message);
      await finish("failed", { error: error.message });
      return false;
    }
    await finish("sent", { providerMessageId: data?.id });
    return true;
  } catch (error) {
    console.error(`[email:${opts.template}] fallo enviando a ${to}:`, error);
    await finish("failed", { error: error instanceof Error ? error.message : String(error) });
    return false;
  }
}

/** Aviso interno al equipo (pedido nuevo, ticket nuevo). No hace nada si no hay buzón configurado. */
export async function notifyStaff(content: EmailContent, opts: Omit<SendOptions, "template"> = {}): Promise<void> {
  if (env.STAFF_NOTIFICATIONS_EMAIL) await sendEmail(env.STAFF_NOTIFICATIONS_EMAIL, content, { ...opts, template: "staff_notice" });
}
