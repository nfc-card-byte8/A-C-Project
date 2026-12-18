/** La tienda vende en Ecuador: dólares estadounidenses con formato local. */
export const CURRENCY = "USD";
export const LOCALE = "es-EC";

const formatter = new Intl.NumberFormat(LOCALE, { style: "currency", currency: CURRENCY });

/** Formatea centavos como precio en dólares: 1999 -> "$19,99". */
export function formatPrice(cents: number): string {
  return formatter.format(cents / 100);
}
