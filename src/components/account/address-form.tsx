"use client";

import { useActionState } from "react";
import { PROVINCES } from "@/lib/ecuador";
import type { FormAction } from "@/lib/form-state";
import { Field, FormMessage, SelectField, SubmitButton } from "../forms/fields";

export type AddressValues = {
  id?: string;
  label?: string;
  recipientName?: string;
  phone?: string;
  province?: string;
  city?: string;
  parish?: string | null;
  line1?: string;
  line2?: string | null;
  reference?: string | null;
  isDefault?: boolean;
};

/** Campos de dirección de Ecuador. Se reutilizan en la cuenta y en el checkout. */
export function AddressFields({
  state,
  initial,
  prefix = "",
}: {
  state: Parameters<typeof Field>[0]["state"];
  initial?: AddressValues;
  prefix?: string;
}) {
  const id = (n: string) => `${prefix}${n}`;
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field id={id("recipientName")} label="Nombre de quien recibe" name="recipientName" autoComplete="name" required defaultValue={initial?.recipientName} state={state} />
      <Field
        id={id("phone")}
        label="Celular"
        name="phone"
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        placeholder="09XXXXXXXX"
        required
        defaultValue={initial?.phone}
        state={state}
        hint="Para coordinar la entrega."
      />
      <SelectField
        id={id("province")}
        label="Provincia"
        name="province"
        autoComplete="address-level1"
        required
        placeholder="Elige una provincia"
        options={PROVINCES}
        defaultValue={initial?.province}
        state={state}
      />
      <Field id={id("city")} label="Ciudad" name="city" autoComplete="address-level2" required defaultValue={initial?.city} state={state} />
      <Field
        id={id("line1")}
        label="Calle principal y número"
        name="line1"
        autoComplete="address-line1"
        required
        defaultValue={initial?.line1}
        state={state}
        className="sm:col-span-2"
      />
      <Field
        id={id("line2")}
        label="Calle secundaria, edificio o departamento"
        name="line2"
        autoComplete="address-line2"
        defaultValue={initial?.line2 ?? undefined}
        state={state}
      />
      <Field id={id("parish")} label="Parroquia o sector" name="parish" defaultValue={initial?.parish ?? undefined} state={state} />
      <Field
        id={id("reference")}
        label="Referencia"
        name="reference"
        placeholder="Ej.: casa blanca frente al parque"
        defaultValue={initial?.reference ?? undefined}
        state={state}
        className="sm:col-span-2"
      />
    </div>
  );
}

export function AddressForm({ action, initial, onDoneLabel = "Guardar dirección" }: { action: FormAction; initial?: AddressValues; onDoneLabel?: string }) {
  const [state, formAction] = useActionState(action, null);
  return (
    <form action={formAction} className="space-y-4" noValidate>
      {initial?.id && <input type="hidden" name="id" value={initial.id} />}
      <FormMessage state={state} />
      <Field label="Nombre de la dirección" name="label" placeholder="Casa, Oficina…" defaultValue={initial?.label ?? "Casa"} state={state} />
      <AddressFields state={state} initial={initial} />
      <label className="flex min-h-11 items-center gap-2 text-sm">
        <input type="checkbox" name="isDefault" value="1" defaultChecked={initial?.isDefault} className="size-4 accent-brand" />
        Usar como dirección principal
      </label>
      <SubmitButton>{onDoneLabel}</SubmitButton>
    </form>
  );
}
