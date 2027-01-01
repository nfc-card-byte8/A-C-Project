import { describe, expect, it } from "vitest";
import { type WhatsappOrder, whatsappOrderMessage, whatsappUrl } from "./whatsapp-order";

const order: WhatsappOrder = {
  number: 1001,
  pdfUrl: "https://t.ec/pedido/abc/nota.pdf",
  customerName: "Carla",
  items: [
    { productName: "Asad", variantName: "Estándar", quantity: 2, unitPriceCents: 2500 },
    { productName: "Yara", variantName: "100 ml", quantity: 1, unitPriceCents: 3000 },
  ],
  subtotalCents: 8000,
  discountCents: 500,
  shippingCents: 0,
  totalCents: 7500,
  shippingMethodName: "Envío a domicilio",
  shippingAddress: { recipientName: "Carla Cliente", phone: "0991234567", line1: "Av. Amazonas", city: "Quito", province: "Pichincha" },
};

describe("pedido por WhatsApp", () => {
  it("incluye número, productos, importes y entrega", () => {
    const text = whatsappOrderMessage(order);
    expect(text).toContain("*Pedido #1001*");
    expect(text).toMatch(/2 × Asad: \$\s?50/);
    expect(text).toMatch(/1 × Yara \(100 ml\): \$\s?30/);
    expect(text).toMatch(/Descuento: -\$\s?5/);
    expect(text).toMatch(/\*Total: \$\s?75/);
    expect(text).toContain("Pedido en PDF: https://t.ec/pedido/abc/nota.pdf\n");
    expect(text).toContain("Av. Amazonas, Quito, Pichincha");
  });
  it("resume pedidos muy largos", () => {
    const items = Array.from({ length: 27 }, () => order.items[0]);
    expect(whatsappOrderMessage({ ...order, items })).toContain("y 2 productos más");
  });
  it("codifica el mensaje en el enlace", () => {
    const url = new URL(whatsappUrl("593983500323", "Pedido #1 & más\notra línea"));
    expect(url.origin + url.pathname).toBe("https://wa.me/593983500323");
    expect(url.searchParams.get("text")).toBe("Pedido #1 & más\notra línea");
    expect(url.hash).toBe("");
  });
});
