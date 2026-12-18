import { describe, expect, it } from "vitest";
import { computeOrderTotals, type CouponRule, evaluateCoupon, shippingPriceCents, splitTax } from "./pricing";

describe("splitTax", () => {
  it("desglosa IVA 15 % de un PVP (no lo suma encima)", () => {
    expect(splitTax(11500)).toEqual({ baseCents: 10000, taxCents: 1500 });
  });
  it("base + IVA siempre suman el total", () => {
    for (const gross of [1, 99, 1999, 4567, 123457]) {
      const { baseCents, taxCents } = splitTax(gross);
      expect(baseCents + taxCents).toBe(gross);
    }
  });
  it("rechaza importes no enteros o negativos", () => {
    expect(() => splitTax(-1)).toThrow();
    expect(() => splitTax(1.5)).toThrow();
  });
});

describe("envío", () => {
  const domicilio = { priceCents: 500, freeOverCents: 5000 };
  it("gratis desde el umbral", () => {
    expect(shippingPriceCents(domicilio, 4999)).toBe(500);
    expect(shippingPriceCents(domicilio, 5000)).toBe(0);
  });
  it("tarifa por provincia", () => {
    expect(shippingPriceCents({ priceCents: 500, freeOverCents: null, provinceRateCents: 1500 }, 9000)).toBe(1500);
  });
});

describe("cupones", () => {
  const base: CouponRule = { type: "percent", value: 10, minSubtotalCents: 0, active: true, startsAt: null, endsAt: null, maxRedemptions: null, maxRedemptionsPerUser: 1 };
  const ctx = { subtotalCents: 10000, now: new Date("2026-12-18"), totalRedemptions: 0, userRedemptions: 0 };
  it("porcentaje y fijo", () => {
    expect(evaluateCoupon(base, ctx)).toEqual({ ok: true, discountCents: 1000 });
    expect(evaluateCoupon({ ...base, type: "fixed", value: 20000 }, ctx)).toEqual({ ok: true, discountCents: 10000 });
  });
  it("caducado, agotado, ya usado, mínimo", () => {
    expect(evaluateCoupon({ ...base, endsAt: new Date("2026-01-01") }, ctx).ok).toBe(false);
    expect(evaluateCoupon({ ...base, maxRedemptions: 5 }, { ...ctx, totalRedemptions: 5 }).ok).toBe(false);
    expect(evaluateCoupon(base, { ...ctx, userRedemptions: 1 }).ok).toBe(false);
    expect(evaluateCoupon({ ...base, minSubtotalCents: 20000 }, ctx).ok).toBe(false);
  });
});

describe("computeOrderTotals", () => {
  it("suma líneas, descuento, envío y desglosa IVA", () => {
    const t = computeOrderTotals({
      lines: [
        { unitPriceCents: 2000, quantity: 1 },
        { unitPriceCents: 1000, quantity: 1 },
      ],
      shipping: { priceCents: 500, freeOverCents: 5000 },
      discountCents: 300,
    });
    expect(t).toMatchObject({ subtotalCents: 3000, discountCents: 300, shippingCents: 500, totalCents: 3200 });
    expect(t.taxableBaseCents + t.taxCents).toBe(3200);
  });
  it("retiro en tienda (sin envío) y descuento acotado", () => {
    const t = computeOrderTotals({ lines: [{ unitPriceCents: 1000, quantity: 1 }], shipping: null, discountCents: 5000 });
    expect(t.totalCents).toBe(0);
  });
});
