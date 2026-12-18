"use client";

import { useActionState } from "react";
import type { FormAction } from "@/lib/form-state";
import { Field, FormMessage, SelectField, SubmitButton } from "../forms/fields";

export type ProfileValues = {
  name: string;
  email: string;
  phone?: string | null;
  documentType?: string | null;
  documentNumber?: string | null;
};

const DOCUMENT_TYPES = [
  { value: "cedula", label: "Cédula" },
  { value: "ruc", label: "RUC" },
  { value: "pasaporte", label: "Pasaporte" },
  { value: "consumidor_final", label: "Consumidor final" },
];

export function ProfileForm({ action, initial }: { action: FormAction; initial: ProfileValues }) {
  const [state, formAction] = useActionState(action, null);
  return (
    <form action={formAction} className="space-y-4" noValidate>
      <FormMessage state={state} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nombre y apellido" name="name" autoComplete="name" required defaultValue={initial.name} state={state} />
        <Field
          label="Correo electrónico"
          name="email"
          type="email"
          defaultValue={initial.email}
          readOnly
          hint="Para cambiar tu correo, escríbenos desde Ayuda y soporte."
          className="[&_input]:bg-stone-100"
        />
        <Field label="Celular" name="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="09XXXXXXXX" defaultValue={initial.phone ?? ""} state={state} />
      </div>
      <fieldset className="grid gap-4 rounded-xl border border-stone-200 p-4 sm:grid-cols-2">
        <legend className="px-1 text-sm font-medium">Datos para tu factura</legend>
        <SelectField label="Tipo de documento" name="documentType" options={DOCUMENT_TYPES} defaultValue={initial.documentType ?? "cedula"} state={state} />
        <Field label="Número de documento" name="documentNumber" inputMode="numeric" defaultValue={initial.documentNumber ?? ""} state={state} />
      </fieldset>
      <SubmitButton>Guardar cambios</SubmitButton>
    </form>
  );
}
