"use client";

import { useActionState } from "react";
import type { FormAction } from "@/lib/form-state";
import { Field, FormMessage, SelectField, SubmitButton } from "../forms/fields";

export function StockAdjustForm({ action, variants }: { action: FormAction; variants: { id: string; label: string }[] }) {
  const [state, formAction] = useActionState(action, null);
  return (
    <form action={formAction} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:items-end" noValidate>
      <div className="sm:col-span-2 lg:col-span-4">
        <FormMessage state={state} />
      </div>
      <SelectField label="Variante" name="variantId" options={variants.map((v) => ({ value: v.id, label: v.label }))} state={state} />
      <Field label="Cantidad (+/−)" name="delta" inputMode="numeric" placeholder="+5 o -1" required state={state} />
      <SelectField
        label="Motivo"
        name="reason"
        options={[
          { value: "restock", label: "Reposición" },
          { value: "return", label: "Devolución" },
          { value: "manual_adjust", label: "Ajuste (rotura, conteo…)" },
        ]}
        state={state}
      />
      <SubmitButton>Ajustar</SubmitButton>
      <Field label="Nota (opcional)" name="note" state={state} className="sm:col-span-2 lg:col-span-4" />
    </form>
  );
}
