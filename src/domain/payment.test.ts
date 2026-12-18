import { describe, expect, it } from "vitest";
import { availablePaymentMethods, initialOrderStatus } from "./payment";

describe("formas de pago", () => {
  it("sin Payphone configurado no se ofrece tarjeta", () => {
    expect(availablePaymentMethods({ totalCents: 1000, payphoneEnabled: false })).toEqual(["bank_transfer", "cash_on_delivery"]);
  });
  it("contra entrega solo hasta $200", () => {
    expect(availablePaymentMethods({ totalCents: 20001, payphoneEnabled: true })).toEqual(["payphone", "bank_transfer"]);
  });
  it("contra entrega pasa directo a preparación", () => {
    expect(initialOrderStatus("cash_on_delivery")).toBe("preparing");
    expect(initialOrderStatus("payphone")).toBe("pending_payment");
  });
});
