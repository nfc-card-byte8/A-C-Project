"use client";

import { useActionState } from "react";
import type { FormAction } from "@/lib/form-state";
import { TICKET_CATEGORY } from "@/lib/labels";
import { Field, FormMessage, SelectField, SubmitButton, TextAreaField } from "../forms/fields";

export function NewTicketForm({
  action,
  orders,
  defaultOrder,
}: {
  action: FormAction;
  orders: { number: number }[];
  defaultOrder?: number;
}) {
  const [state, formAction] = useActionState(action, null);
  return (
    <form action={formAction} className="space-y-4" noValidate>
      <FormMessage state={state} />
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField
          label="¿Sobre qué es tu consulta?"
          name="category"
          required
          options={Object.entries(TICKET_CATEGORY).map(([value, label]) => ({ value, label }))}
          defaultValue={defaultOrder ? "order" : "other"}
          state={state}
        />
        <SelectField
          label="Pedido relacionado"
          name="orderNumber"
          options={[{ value: "", label: "Ninguno" }, ...orders.map((o) => ({ value: String(o.number), label: `Pedido #${o.number}` }))]}
          defaultValue={defaultOrder ? String(defaultOrder) : ""}
          state={state}
        />
      </div>
      <Field label="Asunto" name="subject" required maxLength={120} state={state} />
      <TextAreaField label="Cuéntanos qué pasó" name="message" required rows={6} state={state} />
      <SubmitButton pendingText="Enviando…">Enviar consulta</SubmitButton>
    </form>
  );
}
