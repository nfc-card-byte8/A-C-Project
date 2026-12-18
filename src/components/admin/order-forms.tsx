"use client";

import { useActionState, useState } from "react";
import type { FormAction } from "@/lib/form-state";
import { formatPrice } from "@/lib/money";
import { Field, FormMessage, SelectField, SubmitButton, TextAreaField } from "../forms/fields";

export function OrderStatusForm({ action, orderId, options }: { action: FormAction; orderId: string; options: { status: string; label: string }[] }) {
  const [state, formAction] = useActionState(action, null);
  const [status, setStatus] = useState(options[0]?.status ?? "");
  return (
    <form action={formAction} className="space-y-3" noValidate>
      <input type="hidden" name="id" value={orderId} />
      <FormMessage state={state} />
      <SelectField
        label="Nuevo estado"
        name="status"
        options={options.map((o) => ({ value: o.status, label: o.label }))}
        value={status}
        onChange={(e) => setStatus(e.target.value)}
        state={state}
      />
      {status === "shipped" && (
        <>
          <Field label="Transportista" name="carrier" placeholder="Servientrega, Tramaco…" state={state} />
          <Field label="Número de guía" name="trackingNumber" state={state} />
        </>
      )}
      <TextAreaField label="Nota (la ve el cliente en el historial)" name="note" rows={2} state={state} />
      <label className="flex min-h-10 items-center gap-2 text-sm">
        <input type="checkbox" name="notify" value="1" defaultChecked className="size-4 accent-brand" />
        Avisar al cliente por correo
      </label>
      <SubmitButton className="w-full">Guardar estado</SubmitButton>
    </form>
  );
}

export function ConfirmPaymentForm({ action, orderId }: { action: FormAction; orderId: string }) {
  const [state, formAction] = useActionState(action, null);
  return (
    <form action={formAction} className="space-y-3">
      <input type="hidden" name="id" value={orderId} />
      <FormMessage state={state} />
      <Field label="Referencia del depósito (opcional)" name="reference" state={state} />
      <SubmitButton className="w-full" pendingText="Confirmando…">
        Confirmar pago recibido
      </SubmitButton>
    </form>
  );
}

export function InternalNoteForm({ action, orderId, defaultValue }: { action: FormAction; orderId: string; defaultValue: string }) {
  const [state, formAction] = useActionState(action, null);
  return (
    <form action={formAction} className="space-y-3">
      <input type="hidden" name="id" value={orderId} />
      <FormMessage state={state} />
      <TextAreaField label="Solo la ve el equipo" hideLabel name="note" rows={3} defaultValue={defaultValue} state={state} />
      <SubmitButton variant="secondary">Guardar nota</SubmitButton>
    </form>
  );
}

export function RefundForm({ action, orderId, maxCents }: { action: FormAction; orderId: string; maxCents: number }) {
  const [state, formAction] = useActionState(action, null);
  return (
    <form action={formAction} className="space-y-3">
      <input type="hidden" name="id" value={orderId} />
      <FormMessage state={state} />
      <Field label="Importe en dólares" name="amount" inputMode="decimal" hint={`Máximo ${formatPrice(maxCents)}`} required state={state} />
      <Field label="Motivo" name="reason" required state={state} />
      <label className="flex min-h-10 items-center gap-2 text-sm">
        <input type="checkbox" name="restock" value="1" className="size-4 accent-brand" />
        Devolver las unidades al stock
      </label>
      <p className="text-xs text-stone-500">El dinero se devuelve desde Payphone o por transferencia; aquí solo queda registrado.</p>
      <SubmitButton variant="danger" pendingText="Registrando…">
        Registrar reembolso
      </SubmitButton>
    </form>
  );
}
