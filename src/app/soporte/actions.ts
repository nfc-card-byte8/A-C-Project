"use server";

import { refresh } from "next/cache";
import type { FormState } from "@/lib/form-state";
import { str, toFormState } from "@/lib/form-utils";
import type { TicketPriority, TicketStatus } from "@/domain/support";
import { assignTicket, replyToTicket, setTicketPriority, setTicketStatus } from "@/server/support";

export async function staffReplyAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const internal = formData.get("internal") === "1";
  const result = await replyToTicket(str(formData, "ticketId"), str(formData, "message"), { internal });
  if (result.ok) refresh();
  return toFormState(result, formData, internal ? "Nota interna guardada." : "Respuesta enviada al cliente.");
}

export async function ticketSettingsAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const id = str(formData, "id");
  const status = str(formData, "status") as TicketStatus;
  const priority = str(formData, "priority") as TicketPriority;
  const assignee = str(formData, "assignedTo");
  for (const result of [
    await setTicketStatus(id, status),
    await setTicketPriority(id, priority),
    await assignTicket(id, assignee || null),
  ]) {
    if (!result.ok) return toFormState(result, formData);
  }
  refresh();
  return { ok: true, message: "Consulta actualizada." };
}
