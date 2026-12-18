const formatter = new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR" });

/** Formatea céntimos como precio en euros: 1999 -> "19,99 €". */
export function formatPrice(cents: number): string {
  return formatter.format(cents / 100);
}
