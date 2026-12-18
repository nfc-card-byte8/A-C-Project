"use client";

import { useActionState, useEffect, useRef } from "react";
import type { FormAction } from "@/lib/form-state";
import { Field, FormMessage, SubmitButton } from "../forms/fields";

export function ChangePasswordForm({ action }: { action: FormAction }) {
  const [state, formAction] = useActionState(action, null);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok) ref.current?.reset();
  }, [state]);
  return (
    <form ref={ref} action={formAction} className="space-y-4" noValidate>
      <FormMessage state={state} />
      <Field label="Contraseña actual" name="currentPassword" type="password" autoComplete="current-password" required />
      <Field label="Contraseña nueva" name="password" type="password" autoComplete="new-password" minLength={8} hint="Mínimo 8 caracteres." required />
      <SubmitButton>Cambiar contraseña</SubmitButton>
    </form>
  );
}
