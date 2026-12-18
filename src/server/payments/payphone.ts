/**
 * Cliente de Payphone, "Botón de pagos por redirección" (https://docs.payphone.app/boton-de-pago-por-redireccion).
 *
 * Flujo:
 * 1. prepare(): creamos la transacción y recibimos la URL del formulario (tarjeta o app Payphone).
 * 2. El cliente paga en Payphone y vuelve a responseUrl con ?id=<n>&clientTransactionId=<nuestro id>.
 * 3. confirm(): pedimos el resultado. OBLIGATORIO en menos de 5 minutos o Payphone revierte el cobro.
 *
 * Importes en centavos. amount = amountWithoutTax + amountWithTax + tax (+ service + tip).
 */

const BASE_URL = "https://pay.payphonetodoesposible.com/api";

export type PayphoneConfig = { token: string; storeId?: string; fetch?: typeof fetch };

export type PrepareInput = {
  clientTransactionId: string;
  /** Base imponible gravada con IVA, en centavos. */
  amountWithTaxCents: number;
  taxCents: number;
  /** Importe exento de IVA (normalmente 0). */
  amountWithoutTaxCents?: number;
  reference: string;
  responseUrl: string;
  cancellationUrl: string;
  email?: string;
  phoneNumber?: string;
  documentId?: string;
};

export type PrepareResult = { paymentId: string; payWithCard: string; payWithPayPhone: string };

export type ConfirmResult = {
  approved: boolean;
  statusCode: number;
  transactionStatus: string;
  transactionId: number;
  clientTransactionId: string;
  amountCents: number;
  authorizationCode?: string;
  cardBrand?: string;
  lastDigits?: string;
  message?: string;
  raw: Record<string, unknown>;
};

export class PayphoneError extends Error {
  constructor(message: string, readonly status: number, readonly body: unknown) {
    super(message);
    this.name = "PayphoneError";
  }
}

/** Payphone limita clientTransactionId a 50 caracteres y lo exige único por intento. */
export function makeClientTransactionId(orderNumber: number, attempt: string): string {
  return `AC${orderNumber}-${attempt}`.slice(0, 50);
}

/** Teléfonos de Ecuador al formato que pide Payphone (+593...). */
export function toPayphonePhone(phone: string | undefined | null): string | undefined {
  if (!phone) return undefined;
  const digits = phone.replace(/\D/g, "");
  if (digits.startsWith("593")) return `+${digits}`;
  if (digits.startsWith("0") && digits.length === 10) return `+593${digits.slice(1)}`;
  return undefined;
}

export function createPayphone(config: PayphoneConfig) {
  const doFetch = config.fetch ?? fetch;

  async function call<T>(path: string, body: unknown): Promise<T> {
    const res = await doFetch(`${BASE_URL}${path}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${config.token}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(20_000),
    });
    const data = (await res.json().catch(() => null)) as unknown;
    if (!res.ok) {
      const message = (data as { message?: string } | null)?.message ?? `HTTP ${res.status}`;
      throw new PayphoneError(`Payphone: ${message}`, res.status, data);
    }
    return data as T;
  }

  return {
    async prepare(input: PrepareInput): Promise<PrepareResult> {
      const amountWithoutTax = input.amountWithoutTaxCents ?? 0;
      const body = {
        amount: amountWithoutTax + input.amountWithTaxCents + input.taxCents,
        amountWithoutTax,
        amountWithTax: input.amountWithTaxCents,
        tax: input.taxCents,
        currency: "USD",
        clientTransactionId: input.clientTransactionId,
        storeId: config.storeId,
        reference: input.reference.slice(0, 100),
        responseUrl: input.responseUrl,
        cancellationUrl: input.cancellationUrl,
        email: input.email,
        phoneNumber: input.phoneNumber,
        documentId: input.documentId,
        lang: "es",
        timeZone: -5,
      };
      const data = await call<{ paymentId: string | number; payWithCard: string; payWithPayPhone: string }>("/button/Prepare", body);
      return { paymentId: String(data.paymentId), payWithCard: data.payWithCard, payWithPayPhone: data.payWithPayPhone };
    },

    async confirm(id: number, clientTransactionId: string): Promise<ConfirmResult> {
      const raw = await call<Record<string, unknown>>("/button/V2/Confirm", { id, clientTxId: clientTransactionId });
      const statusCode = Number(raw.statusCode);
      return {
        approved: statusCode === 3,
        statusCode,
        transactionStatus: String(raw.transactionStatus ?? ""),
        transactionId: Number(raw.transactionId ?? id),
        clientTransactionId: String(raw.clientTransactionId ?? clientTransactionId),
        amountCents: Number(raw.amount ?? 0),
        authorizationCode: raw.authorizationCode ? String(raw.authorizationCode) : undefined,
        cardBrand: raw.cardBrand ? String(raw.cardBrand) : undefined,
        lastDigits: raw.lastDigits ? String(raw.lastDigits) : undefined,
        message: raw.message ? String(raw.message) : undefined,
        raw,
      };
    },
  };
}

export type Payphone = ReturnType<typeof createPayphone>;
