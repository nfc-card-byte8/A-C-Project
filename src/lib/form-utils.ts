import type { FormState } from "./form-state";

/** Lee un campo de texto del formulario ("" si falta). */
export function str(formData: FormData, name: string): string {
  const v = formData.get(name);
  return typeof v === "string" ? v.trim() : "";
}

/** Igual que str() pero devuelve undefined si está vacío (para campos opcionales). */
export function opt(formData: FormData, name: string): string | undefined {
  return str(formData, name) || undefined;
}

/** Valores del formulario para volver a rellenarlo tras un error (nunca devuelve contraseñas). */
export function echo(formData: FormData): Record<string, string> {
  const values: Record<string, string> = {};
  for (const [k, v] of formData) {
    if (typeof v === "string" && !/password|token|^\$ACTION/i.test(k)) values[k] = v;
  }
  return values;
}

type ServiceResult = { ok: true } | { ok: false; error: string; fieldErrors?: Record<string, string[]>; field?: string };

/** Convierte la respuesta de un servicio del backend en el estado que entienden los formularios. */
export function toFormState(result: ServiceResult, formData: FormData, okMessage?: string): FormState {
  if (result.ok) return { ok: true, message: okMessage };
  const fieldErrors = result.fieldErrors ?? (result.field ? { [result.field]: [result.error] } : undefined);
  return { ok: false, message: result.error, fieldErrors, values: echo(formData) };
}

/** Solo permite volver a rutas internas (evita redirecciones abiertas a otros dominios). */
export function safeReturnPath(value: string | undefined | null, fallback = "/cuenta"): string {
  return value && value.startsWith("/") && !value.startsWith("//") && !value.startsWith("/\\") ? value : fallback;
}
