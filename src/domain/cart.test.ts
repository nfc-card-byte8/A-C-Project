import { describe, expect, it } from "vitest";
import { assertQuantity, CartError, computeTotals } from "./cart";

describe("computeTotals", () => {
  it("devuelve cero para un carrito vacío", () => {
    expect(computeTotals([])).toEqual({ itemCount: 0, subtotalCents: 0 });
  });

  it("suma unidades y subtotal en centavos", () => {
    const totals = computeTotals([
      { variantId: "a", unitPriceCents: 1999, quantity: 2, stock: 10 },
      { variantId: "b", unitPriceCents: 550, quantity: 3, stock: 10 },
    ]);
    expect(totals).toEqual({ itemCount: 5, subtotalCents: 5648 });
  });
});

describe("assertQuantity", () => {
  it("acepta cantidades dentro del stock", () => {
    expect(assertQuantity(3, 3)).toBe(3);
  });

  it.each([0, -1, 1.5, 100])("rechaza la cantidad %s", (qty) => {
    expect(() => assertQuantity(qty, 1000)).toThrow(CartError);
  });

  it("rechaza superar el stock con un mensaje claro", () => {
    expect(() => assertQuantity(4, 3)).toThrow("Solo quedan 3 unidades disponibles.");
  });

  it("usa singular cuando queda una unidad", () => {
    expect(() => assertQuantity(2, 1)).toThrow("Solo queda 1 unidad disponible.");
  });

  it("avisa de producto agotado", () => {
    expect(() => assertQuantity(1, 0)).toThrow("Este producto está agotado.");
  });
});
