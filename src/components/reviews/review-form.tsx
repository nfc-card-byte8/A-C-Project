"use client";

import { useActionState } from "react";
import { submitReviewAction } from "@/app/productos/[slug]/actions";
import { cn } from "@/lib/cn";
import { Field, FormMessage, SubmitButton, TextAreaField } from "../forms/fields";
import { StarIcon } from "../ui/icons";
import { labelClass } from "../ui/styles";

const LABELS = ["Malo", "Regular", "Bueno", "Muy bueno", "Excelente"];

/** Formulario de reseña. Las estrellas son radios nativos: funcionan con teclado (flechas) y sin JavaScript. */
export function ReviewForm({ slug }: { slug: string }) {
  const [state, action] = useActionState(submitReviewAction, null);
  const ratingError = state?.fieldErrors?.rating?.[0];
  const current = state?.values?.rating;

  return (
    <form action={action} className="space-y-4" noValidate>
      <input type="hidden" name="slug" value={slug} />
      <fieldset aria-describedby={ratingError ? "rating-error" : undefined}>
        <legend className={labelClass}>
          Tu valoración<span aria-hidden className="text-brand"> *</span>
        </legend>
        {/* Orden inverso + peer: al marcar una estrella se iluminan también las anteriores. */}
        <div className="flex w-fit flex-row-reverse justify-end gap-1">
          {[5, 4, 3, 2, 1].map((n) => (
            <label key={n} className="group/star relative cursor-pointer">
              <input
                type="radio"
                name="rating"
                value={n}
                defaultChecked={current === String(n)}
                className="peer sr-only"
                required
              />
              <span className="sr-only">
                {n} {n === 1 ? "estrella" : "estrellas"}, {LABELS[n - 1]}
              </span>
              <StarIcon
                width={32}
                height={32}
                className={cn(
                  "text-ink-soft/40 transition-colors peer-checked:text-brand peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand",
                  "[label:has(input:checked)~label_&]:text-brand",
                )}
                fill="currentColor"
                stroke="none"
              />
            </label>
          ))}
        </div>
        {ratingError && (
          <p id="rating-error" className="mt-1 text-sm text-red-700">
            {ratingError}
          </p>
        )}
      </fieldset>
      <Field label="Título (opcional)" name="title" state={state} maxLength={80} placeholder="Resume tu experiencia" />
      <TextAreaField label="Tu opinión" name="body" state={state} required minLength={10} maxLength={2000} placeholder="¿Qué te pareció? Aroma, duración, calidad…" />
      <FormMessage state={state} />
      <SubmitButton pendingText="Enviando…">Publicar opinión</SubmitButton>
    </form>
  );
}
