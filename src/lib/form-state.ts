/**
 * Respuesta estándar de las Server Actions de formularios.
 * `fieldErrors` usa los nombres de los campos del formulario; `values` permite
 * volver a rellenar el formulario cuando hay errores (sin contraseñas).
 */
export type FormState = {
  ok: boolean;
  message?: string;
  fieldErrors?: Record<string, string[] | undefined>;
  values?: Record<string, string>;
} | null;

export type FormAction = (prev: FormState, formData: FormData) => Promise<FormState>;
