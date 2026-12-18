import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ProductImage } from "@/components/product-image";
import { formatPrice } from "@/lib/money";
import { getCart } from "@/server/cart";
import { updateCartLineAction } from "./actions";

export const metadata: Metadata = { title: "Carrito" };

async function CartContents() {
  const { lines, totals } = await getCart();

  if (lines.length === 0) {
    return (
      <div className="space-y-4">
        <p className="text-stone-600">Tu carrito está vacío.</p>
        <Link href="/productos" className="text-sm font-medium underline">
          Seguir comprando
        </Link>
      </div>
    );
  }

  return (
    <div className="grid gap-10 lg:grid-cols-[1fr_320px]">
      <ul className="divide-y divide-stone-200">
        {lines.map((line) => (
          <li key={line.variantId} className="flex gap-4 py-4">
            <div className="w-24 shrink-0">
              <ProductImage image={line.image} name={line.productName} />
            </div>
            <div className="flex flex-1 flex-col justify-between">
              <div>
                <Link href={`/productos/${line.productSlug}`} className="font-medium hover:underline">
                  {line.productName}
                </Link>
                {line.variantName !== "Estándar" && <p className="text-sm text-stone-500">{line.variantName}</p>}
                <p className="text-sm text-stone-600">{formatPrice(line.unitPriceCents)}</p>
              </div>
              <form action={updateCartLineAction} className="flex items-center gap-2 text-sm">
                <input type="hidden" name="variantId" value={line.variantId} />
                <label className="sr-only" htmlFor={`qty-${line.variantId}`}>
                  Cantidad
                </label>
                <input
                  id={`qty-${line.variantId}`}
                  type="number"
                  name="quantity"
                  min={0}
                  max={Math.min(99, line.stock)}
                  defaultValue={line.quantity}
                  className="w-16 rounded border border-stone-300 px-2 py-1"
                />
                <button type="submit" className="underline">
                  Actualizar
                </button>
              </form>
            </div>
            <p className="font-medium">{formatPrice(line.unitPriceCents * line.quantity)}</p>
          </li>
        ))}
      </ul>
      <aside className="h-fit rounded-lg border border-stone-200 bg-white p-6">
        <div className="flex justify-between">
          <span>Subtotal ({totals.itemCount} artículos)</span>
          <span className="font-semibold">{formatPrice(totals.subtotalCents)}</span>
        </div>
        <p className="mt-2 text-sm text-stone-500">Gastos de envío e impuestos se calculan en el pago.</p>
        <button
          type="button"
          disabled
          className="mt-6 w-full rounded-full bg-stone-300 px-6 py-3 text-sm font-medium text-white"
          title="El pago se activa en la siguiente fase"
        >
          Tramitar pedido (próximamente)
        </button>
      </aside>
    </div>
  );
}

export default function CartPage() {
  return (
    <div>
      <h1 className="mb-6 text-3xl font-semibold tracking-tight">Carrito</h1>
      <Suspense fallback={<p className="text-stone-500">Cargando carrito…</p>}>
        <CartContents />
      </Suspense>
    </div>
  );
}
