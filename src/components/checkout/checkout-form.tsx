"use client";

import { useActionState, useMemo, useState } from "react";
import { cn } from "@/lib/cn";
import type { FormAction } from "@/lib/form-state";
import { PAYMENT_METHOD } from "@/lib/labels";
import { formatPrice } from "@/lib/money";
import { AddressFields, type AddressValues } from "../account/address-form";
import { FormMessage, SubmitButton, TextAreaField } from "../forms/fields";
import { ProductImage } from "../product-image";
import { cardClass } from "../ui/styles";

export type ShippingOption = {
  id: string;
  code: string;
  name: string;
  description: string;
  priceCents: number;
  freeOverCents: number | null;
  minDays: number | null;
  maxDays: number | null;
  requiresAddress: boolean;
  /** Precio especial por provincia (p. ej. Galápagos). */
  provincePrices?: Record<string, number>;
};

export type CheckoutLine = {
  variantId: string;
  productName: string;
  variantName: string;
  quantity: number;
  unitPriceCents: number;
  image: { url: string; alt: string } | null;
};

type SavedAddress = AddressValues & { id: string };

const radioCard =
  "flex cursor-pointer gap-3 rounded-xl border border-stone-300 bg-white p-4 has-[:checked]:border-brand has-[:checked]:ring-2 has-[:checked]:ring-brand/20 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-brand";

function shippingPrice(option: ShippingOption, province: string | undefined, subtotal: number) {
  if (option.freeOverCents !== null && subtotal >= option.freeOverCents) return 0;
  return (province ? option.provincePrices?.[province] : undefined) ?? option.priceCents;
}

function deliveryText(o: ShippingOption) {
  if (o.minDays == null && o.maxDays == null) return null;
  if (o.minDays === o.maxDays || o.maxDays == null) {
    const d = o.minDays ?? o.maxDays;
    return `${d} día${d === 1 ? "" : "s"} hábil${d === 1 ? "" : "es"}`;
  }
  return `${o.minDays ?? 1} a ${o.maxDays} días hábiles`;
}

/**
 * Checkout en una sola página: dirección, envío, pago y resumen.
 * El total que se muestra es orientativo; el servidor recalcula todo al confirmar.
 */
export function CheckoutForm({
  action,
  lines,
  subtotalCents,
  addresses,
  shippingOptions,
  paymentMethods,
  email,
}: {
  action: FormAction;
  lines: CheckoutLine[];
  subtotalCents: number;
  addresses: SavedAddress[];
  shippingOptions: ShippingOption[];
  paymentMethods: string[];
  email: string;
}) {
  const [state, formAction] = useActionState(action, null);
  const defaultAddress = addresses.find((a) => a.isDefault) ?? addresses[0];
  const [addressId, setAddressId] = useState<string>(defaultAddress?.id ?? "new");
  const [newProvince, setNewProvince] = useState<string | undefined>();
  const [shippingCode, setShippingCode] = useState(shippingOptions[0]?.code ?? "");
  const [payment, setPayment] = useState(paymentMethods[0] ?? "");

  const shipping = shippingOptions.find((o) => o.code === shippingCode);
  const province = addressId === "new" ? newProvince : addresses.find((a) => a.id === addressId)?.province;
  const shippingCents = shipping ? shippingPrice(shipping, province, subtotalCents) : 0;
  const totalCents = subtotalCents + shippingCents;
  const needsAddress = shipping?.requiresAddress ?? true;
  const itemCount = useMemo(() => lines.reduce((n, l) => n + l.quantity, 0), [lines]);

  return (
    <form action={formAction} className="grid gap-6 lg:grid-cols-[1fr_380px] lg:gap-10" noValidate>
      <div className="space-y-6">
        <FormMessage state={state} />
        <p className="text-sm text-stone-600">
          Comprando como <strong>{email}</strong>. Te enviaremos la confirmación a este correo.
        </p>

        <Step n={1} title="Método de entrega">
          <div className="grid gap-3">
            {shippingOptions.map((o) => {
              const price = shippingPrice(o, province, subtotalCents);
              return (
                <label key={o.code} className={radioCard}>
                  <input
                    type="radio"
                    name="shippingMethod"
                    value={o.code}
                    checked={shippingCode === o.code}
                    onChange={() => setShippingCode(o.code)}
                    className="mt-1 size-4 accent-brand"
                  />
                  <span className="flex-1">
                    <span className="flex justify-between gap-2 font-medium">
                      {o.name}
                      <span>{price === 0 ? "Gratis" : formatPrice(price)}</span>
                    </span>
                    {o.description && <span className="block text-sm text-stone-600">{o.description}</span>}
                    {deliveryText(o) && <span className="block text-sm text-stone-600">{deliveryText(o)}</span>}
                    {o.freeOverCents !== null && price > 0 && (
                      <span className="block text-xs text-brand">Gratis en compras desde {formatPrice(o.freeOverCents)}</span>
                    )}
                  </span>
                </label>
              );
            })}
          </div>
        </Step>

        {needsAddress && (
          <Step n={2} title="Dirección de entrega">
            {addresses.length > 0 && (
              <div className="mb-4 grid gap-3">
                {addresses.map((a) => (
                  <label key={a.id} className={radioCard}>
                    <input
                      type="radio"
                      name="addressId"
                      value={a.id}
                      checked={addressId === a.id}
                      onChange={() => setAddressId(a.id)}
                      className="mt-1 size-4 accent-brand"
                    />
                    <span className="text-sm">
                      <span className="block font-medium">
                        {a.label} · {a.recipientName}
                      </span>
                      {a.line1}
                      {a.line2 && `, ${a.line2}`} — {a.city}, {a.province}
                    </span>
                  </label>
                ))}
                <label className={radioCard}>
                  <input
                    type="radio"
                    name="addressId"
                    value="new"
                    checked={addressId === "new"}
                    onChange={() => setAddressId("new")}
                    className="mt-1 size-4 accent-brand"
                  />
                  <span className="text-sm font-medium">Usar una dirección nueva</span>
                </label>
              </div>
            )}
            {addressId === "new" && (
              <div onChange={(e) => {
                const t = e.target as unknown as HTMLSelectElement;
                if (t.name === "province") setNewProvince(t.value);
              }}>
                <AddressFields state={state} prefix="co-" />
                <label className="mt-3 flex min-h-11 items-center gap-2 text-sm">
                  <input type="checkbox" name="saveAddress" value="1" defaultChecked className="size-4 accent-brand" />
                  Guardar esta dirección en mi cuenta
                </label>
              </div>
            )}
          </Step>
        )}

        <Step n={needsAddress ? 3 : 2} title="Forma de pago">
          <div className="grid gap-3">
            {paymentMethods.map((m) => (
              <label key={m} className={radioCard}>
                <input
                  type="radio"
                  name="paymentMethod"
                  value={m}
                  checked={payment === m}
                  onChange={() => setPayment(m)}
                  className="mt-1 size-4 accent-brand"
                />
                <span className="text-sm">
                  <span className="block font-medium">{PAYMENT_METHOD[m] ?? m}</span>
                  <span className="text-stone-600">{PAYMENT_HELP[m]}</span>
                </span>
              </label>
            ))}
          </div>
        </Step>

        <TextAreaField label="Notas para tu pedido (opcional)" name="notes" rows={2} maxLength={500} state={state} />
      </div>

      <aside aria-labelledby="resumen-pedido" className={cn(cardClass, "h-fit space-y-4 p-5 lg:sticky lg:top-32")}>
        <h2 id="resumen-pedido" className="text-lg font-semibold">
          Tu pedido ({itemCount})
        </h2>
        <ul className="max-h-64 space-y-3 overflow-y-auto">
          {lines.map((l) => (
            <li key={l.variantId} className="flex gap-3 text-sm">
              <div className="w-14 shrink-0">
                <ProductImage image={l.image} name={l.productName} sizes="56px" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="line-clamp-2 font-medium">{l.productName}</p>
                <p className="text-stone-600">
                  {l.variantName !== "Estándar" && `${l.variantName} · `}Cant. {l.quantity}
                </p>
              </div>
              <p>{formatPrice(l.unitPriceCents * l.quantity)}</p>
            </li>
          ))}
        </ul>
        <dl className="space-y-1 border-t border-stone-200 pt-3 text-sm">
          <div className="flex justify-between">
            <dt>Subtotal</dt>
            <dd>{formatPrice(subtotalCents)}</dd>
          </div>
          <div className="flex justify-between">
            <dt>Envío</dt>
            <dd>{shippingCents === 0 ? "Gratis" : formatPrice(shippingCents)}</dd>
          </div>
          <div className="flex justify-between pt-2 text-base font-semibold">
            <dt>Total</dt>
            <dd>{formatPrice(totalCents)}</dd>
          </div>
        </dl>
        <p className="text-xs text-stone-500">Precios en USD con IVA incluido. El total final se confirma al pagar.</p>
        <SubmitButton pendingText="Procesando…" className="w-full">
          {payment === "payphone" ? "Continuar al pago" : "Confirmar pedido"}
        </SubmitButton>
      </aside>
    </form>
  );
}

const PAYMENT_HELP: Record<string, string> = {
  payphone: "Paga de forma segura con Visa o Mastercard. Te llevaremos a Payphone.",
  transfer: "Te mostramos los datos bancarios al confirmar. Enviamos tu pedido al recibir el pago.",
  bank_transfer: "Te mostramos los datos bancarios al confirmar. Enviamos tu pedido al recibir el pago.",
  cash_on_delivery: "Pagas en efectivo al recibir tu pedido.",
};

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={`paso-${n}`} className={cn(cardClass, "p-5")}>
      <h2 id={`paso-${n}`} className="mb-4 flex items-center gap-3 text-lg font-semibold">
        <span className="flex size-7 items-center justify-center rounded-full bg-brand text-sm text-white" aria-hidden>
          {n}
        </span>
        {title}
      </h2>
      {children}
    </section>
  );
}
