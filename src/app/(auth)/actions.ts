"use server";

import { redirect } from "next/navigation";
import { emailEnabled } from "@/lib/env";
import type { FormState } from "@/lib/form-state";
import { echo, safeReturnPath, str, toFormState } from "@/lib/form-utils";
import { requestPasswordReset, resendVerificationEmail, resetPassword, signIn, signOut, signUp } from "@/server/auth";

export async function signInAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const email = str(formData, "email");
  const result = await signIn({ email, password: String(formData.get("password") ?? "") });
  if (!result.ok) {
    if (result.code === "EMAIL_NOT_VERIFIED") redirect(`/verificar-email?correo=${encodeURIComponent(email)}`);
    return { ok: false, message: result.error, values: echo(formData) };
  }
  redirect(safeReturnPath(str(formData, "next")));
}

export async function signUpAction(_prev: FormState, formData: FormData): Promise<FormState> {
  if (formData.get("terms") !== "1") {
    return { ok: false, fieldErrors: { terms: ["Debes aceptar los términos para crear la cuenta."] }, values: echo(formData) };
  }
  const result = await signUp({
    name: str(formData, "name"),
    email: str(formData, "email"),
    password: String(formData.get("password") ?? ""),
  });
  if (!result.ok) return toFormState(result, formData);
  // Sin email configurado la cuenta queda activa y con la sesión iniciada.
  if (!emailEnabled) redirect("/cuenta?bienvenida=1");
  return {
    ok: true,
    message: `Te enviamos un enlace a ${str(formData, "email")}. Ábrelo para confirmar tu cuenta y empezar a comprar.`,
  };
}

export async function requestResetAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const result = await requestPasswordReset(str(formData, "email"));
  return toFormState(result, formData, "Si existe una cuenta con ese correo, te enviamos un enlace para crear una contraseña nueva.");
}

export async function resetPasswordAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const result = await resetPassword({ token: str(formData, "token"), password: String(formData.get("password") ?? "") });
  if (!result.ok) return { ok: false, message: result.error };
  redirect("/entrar?restablecida=1");
}

export async function resendVerificationAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const result = await resendVerificationEmail(str(formData, "email"));
  return toFormState(result, formData, "Listo. Si la cuenta existe y no está confirmada, te llegará un enlace nuevo en unos minutos.");
}

export async function signOutAction(): Promise<void> {
  await signOut();
  redirect("/");
}
