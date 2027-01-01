import { describe, expect, it } from "vitest";
import { availablePaymentMethods, CASH_ON_DELIVERY_MAX_CENTS, initialOrderStatus, PAYMENT_METHODS, paymentTimeoutMinutes } from "./payment";

describe("formas de pago", () => {
  it("la tienda solo ofrece coordinar el pago por WhatsApp", () => {
    expect(availablePaymentMethods({ totalCents: 1000, payphoneEnabled: true })).toEqual(["whatsapp"]);
  });
  it("si se reactivan las demás, respeta sus reglas", () => {
    expect(availablePaymentMethods({ totalCents: 1000, payphoneEnabled: false }, PAYMENT_METHODS)).toEqual(["whatsapp", "bank_transfer", "cash_on_delivery"]);
    expect(availablePaymentMethods({ totalCents: CASH_ON_DELIVERY_MAX_CENTS + 1, payphoneEnabled: true }, PAYMENT_METHODS)).toEqual(["whatsapp", "payphone", "bank_transfer"]);
  });
  it("contra entrega pasa directo a preparación; WhatsApp espera el pago", () => {
    expect(initialOrderStatus("cash_on_delivery")).toBe("preparing");
    expect(initialOrderStatus("whatsapp")).toBe("pending_payment");
  });
  it("WhatsApp reserva el stock 7 días, también si el pedido no tiene cobro (total $0)", () => {
    expect(paymentTimeoutMinutes("whatsapp")).toBe(7 * 24 * 60);
    expect(paymentTimeoutMinutes(null)).toBe(7 * 24 * 60);
    expect(paymentTimeoutMinutes("cash_on_delivery")).toBeNull();
  });
});
