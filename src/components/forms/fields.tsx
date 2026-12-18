"use client";

import { useFormStatus } from "react-dom";
import { cn } from "@/lib/cn";
import type { FormState } from "@/lib/form-state";
import { buttonClass, inputClass, labelClass } from "../ui/styles";

type FieldProps = React.InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  name: string;
  state?: FormState;
  hint?: string;
};

/** Campo con etiqueta, ayuda y error asociados por aria-describedby. */
export function Field({ label, name, state, hint, id, className, defaultValue, ...props }: FieldProps) {
  const fieldId = id ?? `f-${name}`;
  const error = state?.fieldErrors?.[name]?.[0];
  const describedBy = [hint && `${fieldId}-hint`, error && `${fieldId}-error`].filter(Boolean).join(" ") || undefined;
  return (
    <div className={className}>
      <label htmlFor={fieldId} className={labelClass}>
        {label}
        {props.required && <span aria-hidden className="text-brand"> *</span>}
      </label>
      <input
        id={fieldId}
        name={name}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        defaultValue={state?.values?.[name] ?? defaultValue}
        className={inputClass}
        {...props}
      />
      {hint && (
        <p id={`${fieldId}-hint`} className="mt-1 text-xs text-stone-500">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${fieldId}-error`} className="mt-1 text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}

type SelectProps = React.SelectHTMLAttributes<HTMLSelectElement> & {
  label: string;
  name: string;
  state?: FormState;
  options: readonly (string | { value: string; label: string })[];
  placeholder?: string;
};

export function SelectField({ label, name, state, options, placeholder, id, className, defaultValue, ...props }: SelectProps) {
  const fieldId = id ?? `f-${name}`;
  const error = state?.fieldErrors?.[name]?.[0];
  return (
    <div className={className}>
      <label htmlFor={fieldId} className={labelClass}>
        {label}
        {props.required && <span aria-hidden className="text-brand"> *</span>}
      </label>
      <select
        id={fieldId}
        name={name}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${fieldId}-error` : undefined}
        defaultValue={state?.values?.[name] ?? defaultValue ?? ""}
        className={inputClass}
        {...props}
      >
        {placeholder && (
          <option value="" disabled>
            {placeholder}
          </option>
        )}
        {options.map((o) => {
          const opt = typeof o === "string" ? { value: o, label: o } : o;
          return (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          );
        })}
      </select>
      {error && (
        <p id={`${fieldId}-error`} className="mt-1 text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}

type TextAreaProps = React.TextareaHTMLAttributes<HTMLTextAreaElement> & {
  label: string;
  name: string;
  state?: FormState;
  hideLabel?: boolean;
};

export function TextAreaField({ label, name, state, id, className, hideLabel, defaultValue, ...props }: TextAreaProps) {
  const fieldId = id ?? `f-${name}`;
  const error = state?.fieldErrors?.[name]?.[0];
  return (
    <div className={className}>
      <label htmlFor={fieldId} className={cn(labelClass, hideLabel && "sr-only")}>
        {label}
        {props.required && <span aria-hidden className="text-brand"> *</span>}
      </label>
      <textarea
        id={fieldId}
        name={name}
        rows={4}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${fieldId}-error` : undefined}
        defaultValue={state?.values?.[name] ?? defaultValue}
        className={cn(inputClass, "py-2")}
        {...props}
      />
      {error && (
        <p id={`${fieldId}-error`} className="mt-1 text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}

/** Botón de envío que se desactiva y cambia el texto mientras la acción está en curso. */
export function SubmitButton({
  children,
  pendingText,
  variant = "primary",
  className,
}: {
  children: React.ReactNode;
  pendingText?: string;
  variant?: "primary" | "secondary" | "danger";
  className?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} aria-disabled={pending} className={buttonClass(variant, className)}>
      {pending ? (pendingText ?? "Guardando…") : children}
    </button>
  );
}

/** Mensaje general del formulario (éxito o error), anunciado a lectores de pantalla. */
export function FormMessage({ state }: { state: FormState }) {
  return (
    <div aria-live="polite" role="status">
      {state?.message && (
        <p
          className={cn(
            "rounded-lg px-3 py-2 text-sm",
            state.ok ? "bg-green-50 text-green-900" : "bg-red-50 text-red-800",
          )}
        >
          {state.message}
        </p>
      )}
    </div>
  );
}
