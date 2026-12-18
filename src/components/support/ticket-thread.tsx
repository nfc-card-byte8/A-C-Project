"use client";

import { useActionState, useEffect, useRef } from "react";
import { cn } from "@/lib/cn";
import { formatDateTime } from "@/lib/ecuador";
import type { FormAction } from "@/lib/form-state";
import { FormMessage, SubmitButton, TextAreaField } from "../forms/fields";

export type TicketMessageView = {
  id: string;
  body: string;
  createdAt: Date | string;
  authorName: string | null;
  /** true si lo escribió el equipo (soporte o admin). */
  fromStaff: boolean;
  isInternal?: boolean;
};

/**
 * Conversación de un ticket. `viewer` decide de qué lado se dibuja cada mensaje:
 * el cliente ve sus mensajes a la derecha; el agente, los del equipo.
 */
export function TicketThread({ messages, viewer }: { messages: TicketMessageView[]; viewer: "customer" | "staff" }) {
  return (
    <ol className="space-y-4" aria-label="Mensajes">
      {messages.map((m) => {
        const mine = viewer === "staff" ? m.fromStaff : !m.fromStaff;
        return (
          <li key={m.id} className={cn("flex", mine ? "justify-end" : "justify-start")}>
            <div
              className={cn(
                "max-w-[85%] rounded-2xl px-4 py-3 text-sm sm:max-w-[75%]",
                m.isInternal
                  ? "border border-dashed border-amber-400 bg-amber-50"
                  : mine
                    ? "bg-brand text-white"
                    : "border border-stone-200 bg-white",
              )}
            >
              <p className={cn("mb-1 text-xs", mine && !m.isInternal ? "text-brand-soft" : "text-stone-500")}>
                {m.isInternal && <strong className="text-amber-800">Nota interna · </strong>}
                {m.authorName ?? (m.fromStaff ? "Equipo A/C Project" : "Sistema")} · {formatDateTime(m.createdAt)}
              </p>
              <p className="whitespace-pre-line leading-relaxed">{m.body}</p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export function TicketReplyForm({
  action,
  ticketId,
  allowInternal,
  disabled,
}: {
  action: FormAction;
  ticketId: string;
  allowInternal?: boolean;
  disabled?: boolean;
}) {
  const [state, formAction] = useActionState(action, null);
  const formRef = useRef<HTMLFormElement>(null);
  // Vacía el cuadro de texto después de enviar con éxito.
  useEffect(() => {
    if (state?.ok) formRef.current?.reset();
  }, [state]);
  return (
    <form ref={formRef} action={formAction} className="space-y-3">
      <input type="hidden" name="ticketId" value={ticketId} />
      <FormMessage state={state} />
      <TextAreaField
        label="Tu respuesta"
        name="message"
        required
        disabled={disabled}
        placeholder={disabled ? "Este ticket está cerrado." : "Escribe tu mensaje…"}
        state={state}
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        {allowInternal ? (
          <label className="flex min-h-11 items-center gap-2 text-sm">
            <input type="checkbox" name="internal" value="1" className="size-4 accent-amber-600" />
            Nota interna (el cliente no la ve)
          </label>
        ) : (
          <span />
        )}
        <SubmitButton pendingText="Enviando…">Enviar</SubmitButton>
      </div>
    </form>
  );
}
