"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { addToCartAction } from "@/app/carrito/actions";
import { cn } from "@/lib/cn";
import { Price } from "./price";
import { buttonClass, focusRing } from "./ui/styles";

type Variant = {
  id: string;
  name: string;
  priceCents: number;
  compareAtPriceCents: number | null;
  stock: number;
};

const MAX_PER_ORDER = 10;

export function AddToCartForm({ variants }: { variants: Variant[] }) {
  const [selectedId, setSelectedId] = useState(variants.find((v) => v.stock > 0)?.id ?? variants[0]?.id);
  const [quantity, setQuantity] = useState(1);
  const [state, formAction, pending] = useActionState(addToCartAction, null);
  const selected = variants.find((v) => v.id === selectedId);
  if (!selected) return null;

  const soldOut = selected.stock === 0;
  const max = Math.min(selected.stock, MAX_PER_ORDER);
  const qty = Math.min(quantity, Math.max(max, 1));

  return (
    <form action={formAction} className="space-y-5">
      <Price cents={selected.priceCents} compareAtCents={selected.compareAtPriceCents} className="text-2xl" />
      <p className="text-xs text-stone-500">Precio en dólares, IVA incluido.</p>

      {variants.length > 1 && (
        <fieldset>
          <legend className="mb-2 text-sm font-medium">
            {variants.every((v) => v.name.startsWith("Talla")) ? "Talla" : "Opción"}:{" "}
            <span className="font-normal">{selected.name}</span>
          </legend>
          <div className="flex flex-wrap gap-2">
            {variants.map((v) => (
              <label
                key={v.id}
                className={cn(
                  "flex min-h-11 cursor-pointer items-center rounded-full border px-4 text-sm has-[:checked]:border-brand has-[:checked]:bg-brand has-[:checked]:text-white has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand",
                  v.stock === 0 ? "border-stone-200 text-stone-400 line-through" : "border-stone-300 hover:border-brand",
                )}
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
                {v.stock === 0 && <span className="sr-only"> (agotada)</span>}
              </label>
            ))}
          </div>
        </fieldset>
      )}
      {variants.length === 1 && <input type="hidden" name="variantId" value={selected.id} />}

      <StockNote stock={selected.stock} />

      <div className="flex gap-3">
        {!soldOut && (
          <div className="flex items-center rounded-full border border-stone-300 bg-white">
            <button
              type="button"
              onClick={() => setQuantity(Math.max(1, qty - 1))}
              disabled={qty <= 1}
              className={cn("flex size-11 items-center justify-center rounded-full text-lg disabled:opacity-40", focusRing)}
              aria-label="Quitar una unidad"
            >
              −
            </button>
            <label htmlFor="qty" className="sr-only">
              Cantidad
            </label>
            <input
              id="qty"
              name="quantity"
              value={qty}
              readOnly
              inputMode="numeric"
              aria-live="polite"
              className="w-8 bg-transparent text-center text-sm font-medium focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setQuantity(Math.min(max, qty + 1))}
              disabled={qty >= max}
              className={cn("flex size-11 items-center justify-center rounded-full text-lg disabled:opacity-40", focusRing)}
              aria-label="Añadir una unidad"
            >
              +
            </button>
          </div>
        )}
        <button type="submit" disabled={soldOut || pending} className={buttonClass("primary", "flex-1")}>
          {soldOut ? "Agotado" : pending ? "Añadiendo…" : "Añadir al carrito"}
        </button>
      </div>

      <div aria-live="polite" className="min-h-6 text-sm">
        {state?.ok && (
          <p className="text-green-800">
            {state.message}{" "}
            <Link href="/carrito" className="font-medium underline">
              Ver carrito y pagar
            </Link>
          </p>
        )}
        {state && !state.ok && <p className="text-red-700">{state.message}</p>}
      </div>
    </form>
  );
}

function StockNote({ stock }: { stock: number }) {
  if (stock === 0) return <p className="text-sm font-medium text-red-700">Agotado por ahora.</p>;
  if (stock <= 3)
    return (
      <p className="text-sm font-medium text-amber-800">
        {stock === 1 ? "¡Última unidad disponible!" : `Solo quedan ${stock} unidades.`}
      </p>
    );
  return <p className="text-sm font-medium text-green-800">Disponible</p>;
}
