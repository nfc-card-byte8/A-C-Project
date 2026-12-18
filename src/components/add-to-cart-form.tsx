"use client";

import { useActionState, useState } from "react";
import { addToCartAction } from "@/app/carrito/actions";
import { formatPrice } from "@/lib/money";

type Variant = {
  id: string;
  name: string;
  priceCents: number;
  compareAtPriceCents: number | null;
  stock: number;
};

export function AddToCartForm({ variants }: { variants: Variant[] }) {
  const [selectedId, setSelectedId] = useState(variants.find((v) => v.stock > 0)?.id ?? variants[0]?.id);
  const [state, formAction, pending] = useActionState(addToCartAction, null);
  const selected = variants.find((v) => v.id === selectedId);
  if (!selected) return null;

  const soldOut = selected.stock === 0;

  return (
    <form action={formAction} className="space-y-5">
      <p className="text-2xl">
        {formatPrice(selected.priceCents)}
        {selected.compareAtPriceCents && selected.compareAtPriceCents > selected.priceCents && (
          <s className="ml-3 text-base text-stone-400">{formatPrice(selected.compareAtPriceCents)}</s>
        )}
      </p>

      {variants.length > 1 && (
        <fieldset>
          <legend className="mb-2 text-sm font-medium">
            {variants.every((v) => v.name.startsWith("Talla")) ? "Talla" : "Opción"}
          </legend>
          <div className="flex flex-wrap gap-2">
            {variants.map((v) => (
              <label
                key={v.id}
                className={`cursor-pointer rounded-full border px-4 py-1.5 text-sm has-[:checked]:border-brand has-[:checked]:bg-brand has-[:checked]:text-white ${v.stock === 0 ? "text-stone-400 line-through" : "border-stone-300"}`}
              >
                <input
                  type="radio"
                  name="variantId"
                  value={v.id}
                  checked={v.id === selectedId}
                  onChange={() => setSelectedId(v.id)}
                  className="sr-only"
                />
                {v.name}
              </label>
            ))}
          </div>
        </fieldset>
      )}
      {variants.length === 1 && <input type="hidden" name="variantId" value={selected.id} />}

      <button
        type="submit"
        disabled={soldOut || pending}
        className="w-full rounded-full bg-brand px-6 py-3 text-sm font-medium text-white hover:bg-brand-dark disabled:cursor-not-allowed disabled:bg-stone-300"
      >
        {soldOut ? "Agotado" : pending ? "Añadiendo…" : "Añadir al carrito"}
      </button>

      <p aria-live="polite" className={`text-sm ${state?.ok ? "text-green-700" : "text-red-700"}`}>
        {state?.message}
      </p>
    </form>
  );
}
