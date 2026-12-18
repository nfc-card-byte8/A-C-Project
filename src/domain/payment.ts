/** Formas de pago disponibles en Ecuador y sus reglas. Los valores coinciden con el enum payment_provider. */

export const PAYMENT_METHODS = ["payphone", "bank_transfer", "cash_on_delivery"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const PAYMENT_METHOD_LABEL: Record<string, string> = {
  payphone: "Tarjeta de crédito o débito (Payphone)",
  bank_transfer: "Transferencia o depósito bancario",
  cash_on_delivery: "Pago contra entrega",
  kushki: "Tarjeta (Kushki)",
  datafast: "Tarjeta (Datafast)",
};

/** Tope para contra entrega: por encima el riesgo de rechazo en la puerta es alto. */
export const CASH_ON_DELIVERY_MAX_CENTS = 20000;

/** Plazo para pagar antes de cancelar el pedido y liberar el stock (null = sin plazo). */
export const PAYMENT_TIMEOUT_MINUTES: Record<PaymentMethod, number | null> = {
  payphone: 60,
  bank_transfer: 48 * 60,
  cash_on_delivery: null,
};

export function availablePaymentMethods(input: { totalCents: number; payphoneEnabled: boolean }): PaymentMethod[] {
  const methods: PaymentMethod[] = [];
  if (input.payphoneEnabled && input.totalCents > 0) methods.push("payphone");
  methods.push("bank_transfer");
  if (input.totalCents <= CASH_ON_DELIVERY_MAX_CENTS) methods.push("cash_on_delivery");
  return methods;
}

/** Estado inicial del pedido según la forma de pago. */
export function initialOrderStatus(method: PaymentMethod): "pending_payment" | "preparing" {
  return method === "cash_on_delivery" ? "preparing" : "pending_payment";
}
