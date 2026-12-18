import { describe, expect, it } from "vitest";
import { canTransition, customerCanCancel, ORDER_STATUSES, ORDER_STATUS_LABEL } from "./order-status";

describe("estados del pedido", () => {
  it("flujo normal", () => {
    expect(canTransition("pending_payment", "paid")).toBe(true);
    expect(canTransition("paid", "preparing")).toBe(true);
    expect(canTransition("preparing", "shipped")).toBe(true);
    expect(canTransition("shipped", "delivered")).toBe(true);
  });
  it("no permite volver atrás ni salir de estados finales", () => {
    expect(canTransition("delivered", "paid")).toBe(false);
    expect(canTransition("cancelled", "paid")).toBe(false);
    expect(canTransition("refunded", "delivered")).toBe(false);
  });
  it("el cliente no cancela un pedido enviado", () => {
    expect(customerCanCancel("paid")).toBe(true);
    expect(customerCanCancel("shipped")).toBe(false);
  });
  it("todos los estados tienen etiqueta", () => {
    for (const s of ORDER_STATUSES) expect(ORDER_STATUS_LABEL[s]).toBeTruthy();
  });
});
