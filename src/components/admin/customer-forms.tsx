"use client";

import { useActionState, useState } from "react";
import type { FormAction } from "@/lib/form-state";
import { ROLE } from "@/lib/labels";
import { Field, FormMessage, SelectField, SubmitButton } from "../forms/fields";
import { buttonClass } from "../ui/styles";

export function RoleForm({ action, userId, role }: { action: FormAction; userId: string; role: string }) {
  const [state, formAction] = useActionState(action, null);
  return (
    <form action={formAction} className="space-y-3">
      <input type="hidden" name="id" value={userId} />
      <FormMessage state={state} />
      <SelectField label="Rol" name="role" options={Object.entries(ROLE).map(([value, label]) => ({ value, label }))} defaultValue={role} state={state} />
      <p className="text-xs text-stone-500">Soporte ve pedidos, clientes y consultas. Administrador puede hacer todo.</p>
      <SubmitButton variant="secondary">Cambiar rol</SubmitButton>
    </form>
  );
}

/** Suspender pide confirmar en la página (sin diálogos del navegador). */
export function BanForm({ action, userId, banned }: { action: FormAction; userId: string; banned: boolean }) {
  const [state, formAction] = useActionState(action, null);
  const [open, setOpen] = useState(false);
  if (banned) {
    return (
      <form action={formAction} className="space-y-3">
        <input type="hidden" name="id" value={userId} />
        <input type="hidden" name="unban" value="1" />
        <FormMessage state={state} />
        <SubmitButton variant="secondary">Reactivar cuenta</SubmitButton>
      </form>
    );
  }
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className={buttonClass("ghost", "text-red-700")}>
        Suspender cuenta…
      </button>
    );
  }
  return (
    <form action={formAction} className="space-y-3 rounded-xl border border-red-200 bg-red-50/50 p-4">
      <input type="hidden" name="id" value={userId} />
      <FormMessage state={state} />
      <Field label="Motivo" name="reason" required state={state} />
      <Field label="Días (vacío = indefinido)" name="days" inputMode="numeric" state={state} />
      <p className="text-xs text-stone-600">Se cerrarán sus sesiones y no podrá entrar.</p>
      <div className="flex gap-2">
        <SubmitButton variant="danger">Suspender</SubmitButton>
        <button type="button" onClick={() => setOpen(false)} className={buttonClass("ghost")}>
          Cancelar
        </button>
      </div>
    </form>
  );
}
