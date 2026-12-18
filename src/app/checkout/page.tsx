import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { CheckoutForm } from "@/components/checkout/checkout-form";
import { buttonClass } from "@/components/ui/styles";
import { requireUser } from "@/server/auth";
import { getCart } from "@/server/cart";
import { getCheckoutOptions, quoteCheckout } from "@/server/orders";
import { placeOrderAction, quoteAction } from "./actions";

export const metadata: Metadata = { title: "Finalizar compra", robots: { index: false } };

async function Checkout() {
  const user = await requireUser("/checkout");
  const cart = await getCart();
  if (cart.lines.length === 0) redirect("/carrito");

  if (!user.emailVerified) {
    return (
      <div className="mx-auto max-w-lg rounded-2xl bg-amber-50 p-6 text-amber-900">
        <p className="font-medium">Confirma tu correo para terminar la compra.</p>
        <p className="mt-1 text-sm">Te enviamos un enlace a {user.email}. Tu carrito te espera.</p>
        <Link href="/cuenta" className={buttonClass("secondary", "mt-4")}>
          Reenviar el enlace
        </Link>
      </div>
    );
  }

  const options = await getCheckoutOptions();
  const firstMethod = options.shippingMethods[0];
  const defaultAddress = options.addresses.find((a) => a.isDefault) ?? options.addresses[0];
  const initialQuote = await quoteCheckout({
    shippingMethod: firstMethod?.code ?? "",
    province: firstMethod?.requiresAddress ? defaultAddress?.province : undefined,
  });

  return (
    <CheckoutForm
      action={placeOrderAction}
      quote={quoteAction}
      initialQuote={initialQuote}
      email={user.email}
      lines={cart.lines}
      addresses={options.addresses}
      shippingOptions={options.shippingMethods}
      billingDefaults={options.billingDefaults}
    />
  );
}

export default function CheckoutPage() {
  return (
    <div>
      <h1 className="mb-6 text-2xl font-semibold tracking-tight sm:text-3xl">Finalizar compra</h1>
      <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-stone-200" aria-label="Cargando" />}>
        <Checkout />
      </Suspense>
    </div>
  );
}
