/**
 * Cálculo de importes de un pedido en Ecuador.
 *
 * - Los precios del catálogo son PVP: llevan el IVA incluido (así se muestran al cliente).
 *   El IVA se DESGLOSA del total (total × 15/115), no se suma encima.
 * - IVA general 15 % (src/db/ecuador.ts). Se guarda desglosado porque la factura electrónica del SRI
 *   y Payphone piden base imponible e impuesto por separado.
 * - Todo en centavos enteros; el redondeo se hace una sola vez, sobre el total.
 */
import { IVA_RATE_BPS } from "@/db/ecuador";

export { IVA_RATE_BPS };

/** Separa un importe con IVA incluido en base imponible + IVA. base + iva === gross siempre. */
export function splitTax(grossCents: number, rateBps = IVA_RATE_BPS): { baseCents: number; taxCents: number } {
  if (!Number.isInteger(grossCents) || grossCents < 0) throw new Error("Importe no válido");
  const baseCents = Math.round((grossCents * 10_000) / (10_000 + rateBps));
  return { baseCents, taxCents: grossCents - baseCents };
}

export type ShippingMethodRule = {
  priceCents: number;
  freeOverCents: number | null;
  /** Precio específico para la provincia de entrega, si existe. */
  provinceRateCents?: number | null;
};

/** Precio del envío (con IVA). Envío gratis si el subtotal tras descuento alcanza free_over_cents. */
export function shippingPriceCents(method: ShippingMethodRule, subtotalAfterDiscountCents: number): number {
  if (method.freeOverCents !== null && subtotalAfterDiscountCents >= method.freeOverCents) return 0;
  return method.provinceRateCents ?? method.priceCents;
}

export type CouponRule = {
  type: "percent" | "fixed";
  value: number;
  minSubtotalCents: number;
  active: boolean;
  startsAt: Date | null;
  endsAt: Date | null;
  maxRedemptions: number | null;
  maxRedemptionsPerUser: number | null;
};

export type CouponCheck = { ok: true; discountCents: number } | { ok: false; error: string };

/** Valida un cupón y calcula el descuento sobre el subtotal de productos (no sobre el envío). */
export function evaluateCoupon(
  coupon: CouponRule,
  ctx: { subtotalCents: number; now: Date; totalRedemptions: number; userRedemptions: number },
): CouponCheck {
  if (!coupon.active) return { ok: false, error: "Este cupón no está activo." };
  if (coupon.startsAt && ctx.now < coupon.startsAt) return { ok: false, error: "Este cupón todavía no está vigente." };
  if (coupon.endsAt && ctx.now > coupon.endsAt) return { ok: false, error: "Este cupón ya caducó." };
  if (coupon.maxRedemptions !== null && ctx.totalRedemptions >= coupon.maxRedemptions) return { ok: false, error: "Este cupón ya se agotó." };
  if (coupon.maxRedemptionsPerUser !== null && ctx.userRedemptions >= coupon.maxRedemptionsPerUser) return { ok: false, error: "Ya usaste este cupón." };
  if (ctx.subtotalCents < coupon.minSubtotalCents) {
    return { ok: false, error: `Este cupón requiere una compra mínima de $${(coupon.minSubtotalCents / 100).toFixed(2)}.` };
  }
  const raw = coupon.type === "percent" ? Math.round((ctx.subtotalCents * coupon.value) / 100) : coupon.value;
  return { ok: true, discountCents: Math.min(raw, ctx.subtotalCents) };
}

export type OrderTotals = {
  subtotalCents: number;
  discountCents: number;
  shippingCents: number;
  /** Base imponible gravada con IVA. */
  taxableBaseCents: number;
  taxCents: number;
  totalCents: number;
  taxRateBps: number;
};

export function computeOrderTotals(input: {
  lines: readonly { unitPriceCents: number; quantity: number }[];
  shipping: ShippingMethodRule | null;
  discountCents?: number;
}): OrderTotals {
  const subtotalCents = input.lines.reduce((sum, l) => sum + l.unitPriceCents * l.quantity, 0);
  const discountCents = Math.min(Math.max(0, input.discountCents ?? 0), subtotalCents);
  const shippingCents = input.shipping ? shippingPriceCents(input.shipping, subtotalCents - discountCents) : 0;
  const totalCents = subtotalCents - discountCents + shippingCents;
  const { baseCents, taxCents } = splitTax(totalCents);
  return { subtotalCents, discountCents, shippingCents, taxableBaseCents: baseCents, taxCents, totalCents, taxRateBps: IVA_RATE_BPS };
}
