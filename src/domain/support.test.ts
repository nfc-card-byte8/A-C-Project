import { describe, expect, it } from "vitest";
import { initialPriority, statusAfterMessage } from "./support";

describe("tickets", () => {
  it("respuesta del cliente lo deja pendiente de soporte, incluso si estaba resuelto", () => {
    expect(statusAfterMessage("waiting_customer", "customer")).toBe("waiting_support");
    expect(statusAfterMessage("resolved", "customer")).toBe("waiting_support");
  });
  it("respuesta de soporte lo deja pendiente del cliente; nota interna no cambia nada", () => {
    expect(statusAfterMessage("open", "staff")).toBe("waiting_customer");
    expect(statusAfterMessage("open", "staff", true)).toBe("open");
  });
  it("un ticket cerrado no admite mensajes", () => {
    expect(() => statusAfterMessage("closed", "customer")).toThrow();
  });
  it("pagos entran con prioridad alta", () => {
    expect(initialPriority("payment")).toBe("high");
    expect(initialPriority("product")).toBe("normal");
  });
});
