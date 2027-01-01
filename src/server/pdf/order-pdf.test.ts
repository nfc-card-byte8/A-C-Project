import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { type OrderPdfData, renderOrderPdf } from "./order-pdf";

const order: OrderPdfData = {
  number: 1001,
  status: "pending_payment",
  placedAt: new Date("2027-01-01T16:00:00Z"),
  customerName: "Íñigo Muñoz 🎁",
  email: "correo-larguisimo-".repeat(8) + "@example.com",
  billing: { documentType: "cedula", documentNumber: "1712345678", name: "Íñigo Muñoz" },
  shippingMethodName: "Envío a domicilio",
  shippingAddress: { recipientName: "Íñigo", phone: "0991234567", line1: "Av. Amazonas", city: "Quito", province: "Pichincha" },
  customerNote: "Dejar en portería 李\nGracias",
  items: [{ productName: "Asad EDP", variantName: "Estándar", quantity: 1, unitPriceCents: 3700 }],
  subtotalCents: 3700,
  discountCents: 0,
  shippingCents: 500,
  taxCents: 548,
  totalCents: 4200,
};

describe("nota de pedido en PDF", () => {
  it("se genera aunque haya emojis, otros alfabetos o textos largos", async () => {
    const pdf = await PDFDocument.load(await renderOrderPdf(order));
    expect(pdf.getTitle()).toContain("1001");
    expect(pdf.getPageCount()).toBe(1);
  });
  it("pasa de página con muchos productos", async () => {
    const items = Array.from({ length: 60 }, () => order.items[0]);
    expect((await PDFDocument.load(await renderOrderPdf({ ...order, items }))).getPageCount()).toBeGreaterThan(1);
  });
});
