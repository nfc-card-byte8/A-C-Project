"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import type { FormAction } from "@/lib/form-state";
import { Field, FormMessage, SubmitButton } from "../forms/fields";

export function SignInForm({ action, next }: { action: FormAction; next?: string }) {
  const [state, formAction] = useActionState(action, null);
  return (
    <form action={formAction} className="space-y-4" noValidate>
      {next && <input type="hidden" name="next" value={next} />}
      <FormMessage state={state} />
      <Field label="Correo electrónico" name="email" type="email" autoComplete="email" required state={state} />
      <div>
        <PasswordField label="Contraseña" name="password" autoComplete="current-password" state={state} />
        <Link href="/recuperar" className="mt-2 inline-block text-sm text-brand hover:underline">
          ¿Olvidaste tu contraseña?
        </Link>
      </div>
      <SubmitButton pendingText="Entrando…" className="w-full">
        Entrar
      </SubmitButton>
    </form>
  );
}

export function SignUpForm({ action }: { action: FormAction }) {
  const [state, formAction] = useActionState(action, null);
  if (state?.ok) {
    return (
      <div role="status" className="space-y-3 text-center">
        <p className="text-lg font-medium">Revisa tu correo</p>
        <p className="text-sm text-stone-600">
          {state.message ?? "Te enviamos un enlace para confirmar tu cuenta. Ábrelo para empezar a comprar."}
        </p>
      </div>
    );
  }
  return (
    <form action={formAction} className="space-y-4" noValidate>
      <FormMessage state={state} />
      <Field label="Nombre y apellido" name="name" autoComplete="name" required state={state} />
      <Field label="Correo electrónico" name="email" type="email" autoComplete="email" required state={state} />
      <PasswordField
        label="Contraseña"
        name="password"
        autoComplete="new-password"
        hint="Mínimo 8 caracteres."
        state={state}
      />
      <label className="flex items-start gap-2 text-sm text-stone-700">
        <input type="checkbox" name="terms" value="1" required className="mt-0.5 size-4 accent-brand" />
        <span>Acepto los términos de compra y la política de privacidad.</span>
      </label>
      {state?.fieldErrors?.terms && <p className="text-sm text-red-700">{state.fieldErrors.terms[0]}</p>}
      <SubmitButton pendingText="Creando cuenta…" className="w-full">
        Crear cuenta
      </SubmitButton>
    </form>
  );
}

export function RequestResetForm({ action }: { action: FormAction }) {
  const [state, formAction] = useActionState(action, null);
  if (state?.ok) {
    return (
      <p role="status" className="rounded-lg bg-green-50 p-4 text-sm text-green-900">
        {state.message ?? "Si existe una cuenta con ese correo, te enviamos un enlace para crear una contraseña nueva."}
      </p>
    );
  }
  return (
    <form action={formAction} className="space-y-4" noValidate>
      <FormMessage state={state} />
      <Field label="Correo electrónico" name="email" type="email" autoComplete="email" required state={state} />
      <SubmitButton pendingText="Enviando…" className="w-full">
        Enviar enlace
      </SubmitButton>
    </form>
  );
}

export function ResetPasswordForm({ action, token }: { action: FormAction; token: string }) {
  const [state, formAction] = useActionState(action, null);
  return (
    <form action={formAction} className="space-y-4" noValidate>
      <input type="hidden" name="token" value={token} />
      <FormMessage state={state} />
      <PasswordField label="Contraseña nueva" name="password" autoComplete="new-password" hint="Mínimo 8 caracteres." state={state} />
      <SubmitButton pendingText="Guardando…" className="w-full">
        Guardar contraseña
      </SubmitButton>
    </form>
  );
}

function PasswordField(props: { label: string; name: string; autoComplete: string; hint?: string; state: Parameters<typeof Field>[0]["state"] }) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <Field {...props} type={visible ? "text" : "password"} required minLength={8} className="[&_input]:pr-20" />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-pressed={visible}
        className="absolute right-1 top-7 h-9 rounded-md px-3 text-sm text-brand hover:bg-stone-100"
      >
        {visible ? "Ocultar" : "Mostrar"}
        <span className="sr-only"> contraseña</span>
      </button>
    </div>
  );
}

export function ResendVerificationForm({ action, email }: { action: FormAction; email: string }) {
  const [state, formAction] = useActionState(action, null);
  return (
    <form action={formAction} className="space-y-4" noValidate>
      <FormMessage state={state} />
      <Field label="Correo electrónico" name="email" type="email" autoComplete="email" required defaultValue={email} state={state} />
      <SubmitButton pendingText="Enviando…" variant="secondary" className="w-full">
        Reenviar el enlace
      </SubmitButton>
    </form>
  );
}
