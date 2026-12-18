"use client";

import { useActionState, useState } from "react";
import type { FormAction } from "@/lib/form-state";
import { FormMessage, SubmitButton, TextAreaField } from "../forms/fields";
import { buttonClass } from "../ui/styles";

/** Cancelar pide una confirmación explícita en la propia página (sin diálogos del navegador). */
export function CancelOrderForm({ action, number }: { action: FormAction; number: number }) {
  const [state, formAction] = useActionState(action, null);
  const [open, setOpen] = useState(false);
  if (state?.ok) return <FormMessage state={state} />;
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className={buttonClass("ghost", "text-red-700")}>
        Cancelar pedido
      </button>
    );
  }
  return (
    <form action={formAction} className="w-full space-y-3 rounded-xl border border-red-200 bg-red-50/50 p-4">
      <input type="hidden" name="number" value={number} />
      <FormMessage state={state} />
      <TextAreaField label="¿Por qué lo cancelas? (opcional)" name="reason" rows={2} maxLength={300} />
      <div className="flex flex-wrap gap-2">
        <SubmitButton variant="danger" pendingText="Cancelando…">
          Sí, cancelar pedido
        </SubmitButton>
        <button type="button" onClick={() => setOpen(false)} className={buttonClass("ghost")}>
          No, mantenerlo
        </button>
      </div>
    </form>
  );
}
