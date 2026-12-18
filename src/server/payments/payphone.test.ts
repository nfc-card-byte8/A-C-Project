import { describe, expect, it, vi } from "vitest";
import { createPayphone, makeClientTransactionId, PayphoneError, toPayphonePhone } from "./payphone";

function mockFetch(status: number, body: unknown) {
  return vi.fn(async () => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } }));
}

describe("Payphone", () => {
  it("prepare envía importes en centavos que cuadran y token Bearer", async () => {
    const fetch = mockFetch(200, { paymentId: 77, payWithCard: "https://pay/card", payWithPayPhone: "https://pay/app" });
    const pp = createPayphone({ token: "tok", storeId: "store", fetch });
    const res = await pp.prepare({
      clientTransactionId: "AC1000-x",
      amountWithTaxCents: 10000,
      taxCents: 1500,
      reference: "Pedido 1000",
      responseUrl: "https://t.ec/api/pagos/payphone/retorno",
      cancellationUrl: "https://t.ec/cuenta/pedidos/1000",
    });
    expect(res.payWithCard).toBe("https://pay/card");
    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toMatch(/\/button\/Prepare$/);
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer tok");
    const body = JSON.parse(init.body as string);
    expect(body.amount).toBe(body.amountWithTax + body.tax + body.amountWithoutTax);
    expect(body.amount).toBe(11500);
    expect(body.currency).toBe("USD");
  });

  it("confirm interpreta statusCode 3 como aprobado", async () => {
    const pp = createPayphone({ token: "t", fetch: mockFetch(200, { statusCode: 3, transactionStatus: "Approved", transactionId: 9, clientTransactionId: "c", amount: 11500, authorizationCode: "A1" }) });
    const res = await pp.confirm(9, "c");
    expect(res.approved).toBe(true);
    expect(res.amountCents).toBe(11500);
  });

  it("confirm con statusCode 2 no está aprobado", async () => {
    const pp = createPayphone({ token: "t", fetch: mockFetch(200, { statusCode: 2, transactionStatus: "Canceled" }) });
    expect((await pp.confirm(9, "c")).approved).toBe(false);
  });

  it("errores HTTP lanzan PayphoneError con el mensaje", async () => {
    const pp = createPayphone({ token: "t", fetch: mockFetch(400, { message: "Validaciones fallidas", errorCode: 800 }) });
    await expect(pp.confirm(1, "c")).rejects.toThrow(PayphoneError);
  });

  it("ids y teléfonos", () => {
    expect(makeClientTransactionId(1000, "abc").length).toBeLessThanOrEqual(50);
    expect(toPayphonePhone("0991234567")).toBe("+593991234567");
    expect(toPayphonePhone("+593 99 123 4567")).toBe("+593991234567");
    expect(toPayphonePhone("123")).toBeUndefined();
  });
});
