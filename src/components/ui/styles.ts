import { cn } from "@/lib/cn";

/**
 * Estilos compartidos de la interfaz. Todos los controles tienen al menos 44 px de alto en móvil
 * (objetivo táctil recomendado) y un anillo de foco visible para teclado.
 */
export const focusRing =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";

export function buttonClass(variant: ButtonVariant = "primary", extra?: string) {
  return cn(
    "inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-5 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60",
    focusRing,
    variant === "primary" && "bg-brand text-white hover:bg-brand-dark",
    variant === "secondary" && "border border-stone-300 bg-white text-stone-900 hover:border-brand hover:text-brand",
    variant === "ghost" && "text-stone-700 hover:bg-stone-100",
    variant === "danger" && "bg-red-700 text-white hover:bg-red-800",
    extra,
  );
}

export const inputClass = cn(
  "block min-h-11 w-full rounded-lg border border-stone-300 bg-white px-3 text-base text-stone-900 placeholder:text-stone-400 sm:text-sm",
  "focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 aria-[invalid=true]:border-red-600",
);

export const labelClass = "mb-1 block text-sm font-medium text-stone-800";

export const cardClass = "rounded-2xl border border-stone-200 bg-white";
