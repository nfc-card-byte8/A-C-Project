"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import { cn } from "@/lib/cn";
import type { FormAction } from "@/lib/form-state";
import { formatPrice } from "@/lib/money";
import { AddressFields, type AddressValues } from "../account/address-form";
import { Field, FormMessage, SelectField, SubmitButton, TextAreaField } from "../forms/fields";
import { ProductImage } from "../product-image";
import { buttonClass, cardClass, inputClass } from "../ui/styles";

export type ShippingOption = {
  code: string;
  name: string;
  description: string;
  priceCents: number;
  freeOverCents: number | null;
  minDays: number | null;
  maxDays: number | null;
  requiresAddress: boolean;
};

export type CheckoutLine = {
  variantId: string;
  productName: string;
  variantName: string;
  quantity: number;
  unitPriceCents: number;
  image: { url: string; alt: string } | null;
};

export type Quote = {
  subtotalCents: number;
  discountCents: number;
  shippingCents: number;
  taxCents: number;
  totalCents: number;
  couponError?: string;
  paymentMethods: { method: string; label: string }[];
};

type QuoteFn = (input: { shippingMethod: string; province?: string; couponCode?: string }) => Promise<Quote>;

type SavedAddress = AddressValues & { id: string };

const radioCard =
  "flex cursor-pointer gap-3 rounded-md border border-stone-300 bg-white p-4 has-[:checked]:border-brand has-[:checked]:ring-2 has-[:checked]:ring-brand/20 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-brand";

const PAYMENT_HELP: Record<string, string> = {
  whatsapp: "Al confirmar verás el resumen de tu pedido y un botón para enviárnoslo por WhatsApp. En el chat acordamos contigo la forma de pago.",
  payphone: "Visa o Mastercard, de forma segura. Te llevamos a Payphone para pagar.",
  bank_transfer: "Te mostramos los datos bancarios al confirmar. Enviamos tu pedido al recibir el pago (plazo: 48 h).",
  cash_on_delivery: "Pagas en efectivo cuando recibes tu pedido.",
};

const DOCUMENT_TYPES = [
  { value: "consumidor_final", label: "Consumidor final (sin datos)" },
  { value: "cedula", label: "Cédula" },
  { value: "ruc", label: "RUC" },
  { value: "pasaporte", label: "Pasaporte" },
];

function deliveryText(o: ShippingOption) {
  if (o.minDays == null && o.maxDays == null) return null;
  if (o.minDays === o.maxDays || o.maxDays == null) {
    const d = o.minDays ?? o.maxDays;
    return `${d} día${d === 1 ? "" : "s"} hábil${d === 1 ? "" : "es"}`;
  }
  return `${o.minDays ?? 1} a ${o.maxDays} días hábiles`;
}

/**
 * Checkout en una sola página: entrega, dirección, factura, pago y resumen.
 * Cada cambio de envío, provincia o cupón pide al servidor un presupuesto nuevo (quote).
 */
export function CheckoutForm({
  action,
  quote: quoteFn,
  initialQuote,
  lines,
  addresses,
  shippingOptions,
  email,
  billingDefaults,
}: {
  action: FormAction;
  quote: QuoteFn;
  initialQuote: Quote;
  lines: CheckoutLine[];
  addresses: SavedAddress[];
  shippingOptions: ShippingOption[];
  email: string;
  billingDefaults: { documentType: string; documentNumber: string; name: string };
}) {
  const [state, formAction] = useActionState(action, null);
  const defaultAddress = addresses.find((a) => a.isDefault) ?? addresses[0];
  const [addressId, setAddressId] = useState<string>(defaultAddress?.id ?? "new");
  const [newProvince, setNewProvince] = useState<string | undefined>();
  const [shippingCode, setShippingCode] = useState(shippingOptions[0]?.code ?? "");
  const [couponInput, setCouponInput] = useState("");
  const [coupon, setCoupon] = useState("");
  const [quote, setQuote] = useState(initialQuote);
  const [payment, setPayment] = useState(initialQuote.paymentMethods[0]?.method ?? "");
  const [documentType, setDocumentType] = useState(billingDefaults.documentType);
  const [quoting, startQuote] = useTransition();

  const shipping = shippingOptions.find((o) => o.code === shippingCode);
  const needsAddress = shipping?.requiresAddress ?? true;
  const province = !needsAddress
    ? undefined
    : addressId === "new"
      ? newProvince
      : addresses.find((a) => a.id === addressId)?.province;

  useEffect(() => {
    startQuote(async () => {
      const next = await quoteFn({ shippingMethod: shippingCode, province, couponCode: coupon || undefined });
      setQuote(next);
      // Si la forma de pago elegida deja de estar disponible (p. ej. contra entrega > $200), se cambia.
      setPayment((p) => (next.paymentMethods.some((m) => m.method === p) ? p : (next.paymentMethods[0]?.method ?? "")));
    });
  }, [quoteFn, shippingCode, province, coupon]);

  const itemCount = lines.reduce((n, l) => n + l.quantity, 0);
  let step = 0;

  return (
    <form action={formAction} className="grid gap-6 lg:grid-cols-[1fr_380px] lg:gap-10" noValidate>
      <div className="min-w-0 space-y-6">
        <FormMessage state={state} />
        <p className="text-sm text-ink-soft">
          Comprando como <strong>{email}</strong>. Te enviaremos la confirmación a este correo.
        </p>

        <Step n={++step} title="¿Cómo quieres recibirlo?">
          <div className="grid gap-3">
            {shippingOptions.map((o) => (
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
                    <span>{o.priceCents === 0 ? "Gratis" : `Desde ${formatPrice(o.priceCents)}`}</span>
                  </span>
                  {o.description && <span className="block text-sm text-ink-soft">{o.description}</span>}
                  {deliveryText(o) && <span className="block text-sm text-ink-soft">{deliveryText(o)}</span>}
                  {o.freeOverCents !== null && (
                    <span className="block text-xs text-brand">Gratis en compras desde {formatPrice(o.freeOverCents)}</span>
                  )}
                </span>
              </label>
            ))}
          </div>
        </Step>

        {needsAddress && (
          <Step n={++step} title="Dirección de entrega">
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
              <div
                onChange={(e) => {
                  const t = e.target as unknown as HTMLSelectElement;
                  if (t.name === "province") setNewProvince(t.value);
                }}
              >
                <AddressFields state={state} prefix="co-" />
                <label className="mt-3 flex min-h-11 items-center gap-2 text-sm">
                  <input type="checkbox" name="saveAddress" value="1" defaultChecked className="size-4 accent-brand" />
                  Guardar esta dirección en mi cuenta
                </label>
              </div>
            )}
          </Step>
        )}

        <Step n={++step} title="Datos de facturación">
          <div className="grid gap-4 sm:grid-cols-2">
            <SelectField
              label="Factura a nombre de"
              name="documentType"
              options={DOCUMENT_TYPES}
              value={documentType}
              onChange={(e) => setDocumentType(e.target.value)}
              state={state}
            />
            {documentType !== "consumidor_final" && (
              <>
                <Field
                  label={documentType === "ruc" ? "Número de RUC" : documentType === "cedula" ? "Número de cédula" : "Número de pasaporte"}
                  name="documentNumber"
                  inputMode={documentType === "pasaporte" ? "text" : "numeric"}
                  required
                  defaultValue={billingDefaults.documentNumber}
                  state={state}
                />
                <Field
                  label={documentType === "ruc" ? "Razón social" : "Nombre completo"}
                  name="billingName"
                  required
                  defaultValue={billingDefaults.name}
                  state={state}
                  className="sm:col-span-2"
                />
              </>
            )}
          </div>
        </Step>

        <Step n={++step} title="Forma de pago">
          <div className="grid gap-3">
            {quote.paymentMethods.map((m) => (
              <label key={m.method} className={radioCard}>
                <input
                  type="radio"
                  name="paymentMethod"
                  value={m.method}
                  checked={payment === m.method}
                  onChange={() => setPayment(m.method)}
                  className="mt-1 size-4 accent-brand"
                />
                <span className="text-sm">
                  <span className="block font-medium">{m.label}</span>
                  <span className="text-ink-soft">{PAYMENT_HELP[m.method]}</span>
                </span>
              </label>
            ))}
          </div>
        </Step>

        <TextAreaField label="Notas para tu pedido (opcional)" name="notes" rows={2} maxLength={500} state={state} />
      </div>

      <aside
        aria-labelledby="resumen-pedido"
        aria-busy={quoting}
        className={cn(cardClass, "h-fit space-y-4 p-5 lg:sticky lg:top-32")}
      >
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
                <p className="text-ink-soft">
                  {l.variantName !== "Estándar" && `${l.variantName} · `}Cant. {l.quantity}
                </p>
              </div>
              <p>{formatPrice(l.unitPriceCents * l.quantity)}</p>
            </li>
          ))}
        </ul>

        <div>
          <label htmlFor="coupon" className="mb-1 block text-sm font-medium">
            Cupón de descuento
          </label>
          <div className="flex gap-2">
            <input
              id="coupon"
              name="couponCode"
              value={couponInput}
              onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
              autoComplete="off"
              aria-describedby={quote.couponError ? "coupon-error" : undefined}
              className={inputClass}
            />
            <button type="button" onClick={() => setCoupon(couponInput.trim())} className={buttonClass("secondary")}>
              Aplicar
            </button>
          </div>
          {coupon && quote.couponError && (
            <p id="coupon-error" className="mt-1 text-sm text-red-700">
              {quote.couponError}
            </p>
          )}
        </div>

        <dl className={cn("space-y-1 border-t border-line pt-3 text-sm transition-opacity", quoting && "opacity-60")} aria-live="polite">
          <div className="flex justify-between">
            <dt>Subtotal</dt>
            <dd>{formatPrice(quote.subtotalCents)}</dd>
          </div>
          {quote.discountCents > 0 && (
            <div className="flex justify-between text-brand">
              <dt>Descuento</dt>
              <dd>−{formatPrice(quote.discountCents)}</dd>
            </div>
          )}
          <div className="flex justify-between">
            <dt>Envío</dt>
            <dd>{needsAddress && !province ? "Elige la provincia" : quote.shippingCents === 0 ? "Gratis" : formatPrice(quote.shippingCents)}</dd>
          </div>
          <div className="flex justify-between pt-2 text-base font-semibold">
            <dt>Total</dt>
            <dd>{formatPrice(quote.totalCents)}</dd>
          </div>
          <div className="flex justify-between text-xs text-ink-soft">
            <dt>IVA incluido (15 %)</dt>
            <dd>{formatPrice(quote.taxCents)}</dd>
          </div>
        </dl>
        <SubmitButton pendingText="Procesando…" className="w-full">
          {payment === "payphone" ? "Continuar al pago" : "Confirmar pedido"}
        </SubmitButton>
        <p className="text-center text-xs text-ink-soft">Al confirmar aceptas los términos de compra.</p>
      </aside>
    </form>
  );
}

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
