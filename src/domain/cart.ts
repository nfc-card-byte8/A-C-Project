/**
 * Reglas de negocio del carrito, sin dependencias de base de datos ni de framework,
 * para poder probarlas de forma aislada.
 */

export const MAX_QUANTITY_PER_LINE = 99;

export type CartLine = {
  variantId: string;
  unitPriceCents: number;
  quantity: number;
  stock: number;
};

export type CartTotals = {
  itemCount: number;
  subtotalCents: number;
};

export class CartError extends Error {
  constructor(
    public readonly code: "invalid_quantity" | "out_of_stock" | "not_found",
    message: string,
  ) {
    super(message);
    this.name = "CartError";
  }
}

export function computeTotals(lines: readonly CartLine[]): CartTotals {
  return lines.reduce<CartTotals>(
    (acc, line) => ({
      itemCount: acc.itemCount + line.quantity,
      subtotalCents: acc.subtotalCents + line.unitPriceCents * line.quantity,
    }),
    { itemCount: 0, subtotalCents: 0 },
  );
}

/**
 * Valida la cantidad final de una línea. Devuelve la cantidad si es válida
 * o lanza CartError con un mensaje apto para mostrar al cliente.
 */
export function assertQuantity(quantity: number, stock: number): number {
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QUANTITY_PER_LINE) {
    throw new CartError("invalid_quantity", "La cantidad no es válida.");
  }
  if (quantity > stock) {
    throw new CartError(
      "out_of_stock",
      stock === 0 ? "Este producto está agotado." : stock === 1
          ? "Solo queda 1 unidad disponible."
          : `Solo quedan ${stock} unidades disponibles.`,
    );
  }
  return quantity;
}
