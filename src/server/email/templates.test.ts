import { describe, expect, it } from "vitest";
import { escapeHtml, orderConfirmation, ticketReply } from "./templates";

describe("plantillas de email", () => {
  it("escapa HTML de datos del cliente", () => {
    expect(escapeHtml(`<script>"x"</script>`)).toBe("&lt;script&gt;&quot;x&quot;&lt;/script&gt;");
    const mail = ticketReply({ number: 1, customerName: "<b>Ana</b>", subject: "x", message: "<img src=x>", url: "https://t.ec/x" });
    expect(mail.html).not.toContain("<img src=x>");
    expect(mail.html).not.toContain("<b>Ana</b>");
  });
  it("confirmación de pedido incluye total e instrucciones de transferencia", () => {
    const mail = orderConfirmation({
      number: 1001,
      customerName: "Ana",
      url: "https://t.ec/cuenta/pedidos/1001",
      items: [{ name: "Perfume", quantity: 2, unitPriceCents: 2500 }],
      subtotalCents: 5000,
      shippingCents: 0,
      discountCents: 0,
      taxCents: 652,
      totalCents: 5000,
      paymentMethodLabel: "Transferencia",
      paymentInstructions: ["Banco Pichincha", "Cuenta 123"],
      whatsappUrl: "https://wa.me/593983500323?text=Pedido",
    });
    expect(mail.subject).toContain("1001");
    expect(mail.html).toContain("Banco Pichincha");
    expect(mail.text).toMatch(/50/);
    expect(mail.html).toContain("https://wa.me/593983500323?text=Pedido");
  });
});
