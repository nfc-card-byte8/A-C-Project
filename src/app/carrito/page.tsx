import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ProductImage } from "@/components/product-image";
import { TrashIcon } from "@/components/ui/icons";
import { buttonClass, cardClass, focusRing } from "@/components/ui/styles";
import { cn } from "@/lib/cn";
import { formatPrice } from "@/lib/money";
import { getCart } from "@/server/cart";
import { updateCartLineAction } from "./actions";

export const metadata: Metadata = { title: "Carrito", robots: { index: false } };

const stepClass = cn(
  "flex size-10 items-center justify-center rounded-full text-lg hover:bg-stone-100 disabled:opacity-40",
  focusRing,
);

async function CartContents() {
  const { lines, totals } = await getCart();

  if (lines.length === 0) {
    return (
      <div className={cn(cardClass, "p-8 text-center")}>
        <p className="text-lg font-medium">Tu carrito está vacío.</p>
        <p className="mt-1 text-stone-600">Descubre perfumes, maquillaje, cuidado facial y más.</p>
        <Link href="/productos" className={buttonClass("primary", "mt-6")}>
          Seguir comprando
        </Link>
      </div>
    );
  }

  const unavailable = lines.some((l) => l.quantity > l.stock);

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px] lg:gap-10">
      <ul className={cn(cardClass, "divide-y divide-stone-200 px-4")} aria-label="Productos en el carrito">
        {lines.map((line) => (
          <li key={line.variantId} className="flex gap-3 py-4 sm:gap-4">
            <div className="w-20 shrink-0 sm:w-24">
              <ProductImage image={line.image} name={line.productName} sizes="96px" />
            </div>
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <div className="flex justify-between gap-3">
                <div className="min-w-0">
                  <Link
                    href={`/productos/${line.productSlug}`}
                    className="line-clamp-2 font-medium hover:text-brand hover:underline"
                  >
                    {line.productName}
                  </Link>
                  {line.variantName !== "Estándar" && <p className="text-sm text-stone-600">{line.variantName}</p>}
                  <p className="text-sm text-stone-600">{formatPrice(line.unitPriceCents)} c/u</p>
                </div>
                <p className="shrink-0 font-semibold">{formatPrice(line.unitPriceCents * line.quantity)}</p>
              </div>
              {line.quantity > line.stock && (
                <p className="text-sm font-medium text-red-700">
                  {line.stock === 0 ? "Este producto se agotó." : `Solo quedan ${line.stock} unidades.`}
                </p>
              )}
              <div className="flex items-center justify-between">
                {/* Formularios sin JavaScript: cada botón envía la nueva cantidad. */}
                <form action={updateCartLineAction} className="flex items-center rounded-full border border-stone-300">
                  <input type="hidden" name="variantId" value={line.variantId} />
                  <button
                    name="quantity"
                    value={line.quantity - 1}
                    className={stepClass}
                    aria-label={`Quitar una unidad de ${line.productName}`}
                  >
                    −
                  </button>
                  <span className="w-8 text-center text-sm font-medium" aria-label={`Cantidad: ${line.quantity}`}>
                    {line.quantity}
                  </span>
                  <button
                    name="quantity"
                    value={line.quantity + 1}
                    disabled={line.quantity >= Math.min(line.stock, 99)}
                    className={stepClass}
                    aria-label={`Añadir una unidad de ${line.productName}`}
                  >
                    +
                  </button>
                </form>
                <form action={updateCartLineAction}>
                  <input type="hidden" name="variantId" value={line.variantId} />
                  <button
                    name="quantity"
                    value={0}
                    className={cn(
                      "flex min-h-10 items-center gap-1.5 rounded-full px-3 text-sm text-stone-600 hover:bg-stone-100 hover:text-red-700",
                      focusRing,
                    )}
                  >
                    <TrashIcon width={16} height={16} />
                    Eliminar<span className="sr-only"> {line.productName}</span>
                  </button>
                </form>
              </div>
            </div>
          </li>
        ))}
      </ul>

      <aside aria-labelledby="resumen" className={cn(cardClass, "h-fit p-5 lg:sticky lg:top-32")}>
        <h2 id="resumen" className="text-lg font-semibold">
          Resumen
        </h2>
        <dl className="mt-4 space-y-2 text-sm">
          <div className="flex justify-between">
            <dt>Productos ({totals.itemCount})</dt>
            <dd>{formatPrice(totals.subtotalCents)}</dd>
          </div>
          <div className="flex justify-between text-stone-600">
            <dt>Envío</dt>
            <dd>Se calcula al pagar</dd>
          </div>
          <div className="flex justify-between border-t border-stone-200 pt-3 text-base font-semibold">
            <dt>Subtotal</dt>
            <dd>{formatPrice(totals.subtotalCents)}</dd>
          </div>
        </dl>
        <p className="mt-1 text-xs text-stone-500">Precios en USD con IVA incluido.</p>
        {unavailable ? (
          <p className="mt-5 rounded-lg bg-red-50 p-3 text-sm text-red-800">
            Ajusta las cantidades marcadas en rojo para continuar.
          </p>
        ) : (
          <Link href="/checkout" className={buttonClass("primary", "mt-5 w-full")}>
            Continuar con el pago
          </Link>
        )}
        <Link href="/productos" className={buttonClass("ghost", "mt-2 w-full")}>
          Seguir comprando
        </Link>
      </aside>
    </div>
  );
}

export default function CartPage() {
  return (
    <div>
      <h1 className="mb-6 text-2xl font-semibold tracking-tight sm:text-3xl">Carrito</h1>
      <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-stone-200" aria-label="Cargando carrito" />}>
        <CartContents />
      </Suspense>
    </div>
  );
}
