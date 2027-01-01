/**
 * Prueba de integración del backend contra PostgreSQL real (migrado y con catálogo importado).
 * Recorre: registro → verificación → compra (WhatsApp y Payphone simulado) → cancelación →
 * panel de admin (productos, estados, pagos, métricas) → soporte.
 *
 * Uso: pnpm db:migrate && pnpm db:seed && pnpm db:seed:reference && pnpm test:integration
 */
import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

// ── Simulación del entorno de petición de Next.js ──
const jar = new Map<string, string>();
const state = { cookieHeader: "" };

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ cookie: state.cookieHeader, "user-agent": "vitest", origin: "http://localhost:3000" }),
  cookies: async () => ({
    get: (name: string) => (jar.has(name) ? { name, value: jar.get(name)! } : undefined),
    set: (name: string, value: string) => void jar.set(name, value),
    delete: (name: string) => void jar.delete(name),
    getAll: () => [...jar.entries()].map(([name, value]) => ({ name, value })),
    has: (name: string) => jar.has(name),
  }),
}));
vi.mock("next/cache", () => ({ revalidateTag: () => {}, updateTag: () => {}, cacheLife: () => {}, cacheTag: () => {}, refresh: () => {} }));
vi.mock("next/server", () => ({ after: (fn: () => unknown) => void Promise.resolve().then(fn) }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT ${url}`);
  },
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
}));

// Payphone simulado
process.env.PAYPHONE_TOKEN = "test-token";
process.env.PAYPHONE_STORE_ID = "store";
const realFetch = globalThis.fetch;
let payphoneAmount = 0;
globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
  const u = String(url);
  if (u.includes("/button/Prepare")) {
    payphoneAmount = JSON.parse(String(init?.body)).amount;
    return Response.json({ paymentId: 1, payWithCard: "https://pay.payphone.test/card", payWithPayPhone: "https://pay.payphone.test/app" });
  }
  if (u.includes("/button/V2/Confirm")) {
    const body = JSON.parse(String(init?.body));
    return Response.json({ statusCode: 3, transactionStatus: "Approved", transactionId: body.id, clientTransactionId: body.clientTxId, amount: payphoneAmount, authorizationCode: "AUT123", cardBrand: "Visa", lastDigits: "4242" });
  }
  return realFetch(url, init);
}) as typeof fetch;

const { db } = await import("@/db/client");
const schema = await import("@/db/schema");
const { auth } = await import("@/server/auth/config");
const orders = await import("@/server/orders");
const payments = await import("@/server/payments/service");
const adminProducts = await import("@/server/admin/products");
const adminOrders = await import("@/server/admin/orders");
const adminCustomers = await import("@/server/admin/customers");
const metrics = await import("@/server/admin/metrics");
const support = await import("@/server/support");
const account = await import("@/server/account");

const stamp = Date.now();
const customerEmail = `cliente+${stamp}@example.com`;
const adminEmail = `admin+${stamp}@example.com`;
const password = "contraseña-segura-1";

async function signInAs(email: string) {
  const res = await auth.api.signInEmail({ body: { email, password }, returnHeaders: true });
  const setCookie = res.headers.getSetCookie();
  state.cookieHeader = setCookie.map((c) => c.split(";")[0]).join("; ");
  const cart = jar.get("cart_id");
  if (cart) state.cookieHeader += `; cart_id=${cart}`;
}

async function newCart(variantId: string, quantity: number) {
  const [cart] = await db.insert(schema.carts).values({}).returning();
  await db.insert(schema.cartItems).values({ cartId: cart.id, variantId, quantity });
  jar.set("cart_id", cart.id);
  return cart.id;
}

let variantId: string;
let customerId: string;

beforeAll(async () => {
  for (const email of [customerEmail, adminEmail]) {
    await auth.api.signUpEmail({ body: { name: email.startsWith("admin") ? "Ana Admin" : "Carla Cliente", email, password } });
    await db.update(schema.users).set({ emailVerified: true }).where(eq(schema.users.email, email));
  }
  await db.update(schema.users).set({ role: "admin" }).where(eq(schema.users.email, adminEmail));
  customerId = (await db.query.users.findFirst({ where: eq(schema.users.email, customerEmail) }))!.id;

  const variant = await db.query.productVariants.findFirst({ with: { product: true }, where: (v, { gt }) => gt(v.priceCents, 0) });
  variantId = variant!.id;
  await db.update(schema.productVariants).set({ stock: 3 }).where(eq(schema.productVariants.id, variantId));
  await db.update(schema.products).set({ status: "active" }).where(eq(schema.products.id, variant!.productId));
});

afterAll(() => {
  globalThis.fetch = realFetch;
});

describe("cuentas", () => {
  it("con email configurado, el registro exige verificar el correo; sin él, la cuenta queda activa", async () => {
    const { emailEnabled } = await import("@/lib/env");
    const email = `noverif+${stamp}@example.com`;
    await auth.api.signUpEmail({ body: { name: "Sin Verificar", email, password } });
    if (emailEnabled) {
      await expect(auth.api.signInEmail({ body: { email, password } })).rejects.toMatchObject({ body: { code: "EMAIL_NOT_VERIFIED" } });
    } else {
      await expect(auth.api.signInEmail({ body: { email, password } })).resolves.toMatchObject({ user: { email } });
    }
  });

  it("rol por defecto: cliente", async () => {
    await signInAs(customerEmail);
    const { getCurrentUser } = await import("@/server/auth");
    const me = await getCurrentUser();
    expect(me).toMatchObject({ email: customerEmail, role: "customer", emailVerified: true });
  });

  it("perfil y direcciones", async () => {
    await signInAs(customerEmail);
    expect(await account.updateProfile({ name: "Carla Cliente", phone: "0991234567", documentType: "cedula", documentNumber: "123" })).toMatchObject({ ok: false });
    expect(await account.updateProfile({ name: "Carla Cliente", phone: "0991234567", documentType: "cedula", documentNumber: "1712345678" })).toMatchObject({ ok: true });
    const saved = await account.saveAddress(null, { recipientName: "Carla Cliente", phone: "0991234567", province: "Pichincha", city: "Quito", line1: "Av. Amazonas N24-03" });
    expect(saved.ok).toBe(true);
    const list = await account.listAddresses();
    expect(list).toHaveLength(1);
    expect(list[0].isDefault).toBe(true);
  });

  it("un cliente no entra al panel de admin", async () => {
    await signInAs(customerEmail);
    await expect(metrics.getDashboardStats()).rejects.toThrow("NOT_FOUND");
  });
});

describe("pedidos", () => {
  let orderNumber: number;

  it("compra por WhatsApp: descuenta stock, registra inventario, historial y pago", async () => {
    await signInAs(customerEmail);
    await newCart(variantId, 2);
    const [address] = await account.listAddresses();
    const quote = await orders.quoteCheckout({ shippingMethod: "domicilio", province: "Pichincha" });
    expect(quote.taxCents + quote.taxableBaseCents).toBe(quote.totalCents);

    const res = await orders.placeOrder({ shippingMethod: "domicilio", addressId: address.id, paymentMethod: "whatsapp" });
    expect(res).toMatchObject({ ok: true, next: { type: "order" } });
    if (!res.ok) return;
    orderNumber = res.number;

    const order = await db.query.orders.findFirst({ where: eq(schema.orders.number, orderNumber), with: { items: true, payments: true, statusHistory: true } });
    expect(order).toMatchObject({ status: "pending_payment", paymentStatus: "unpaid", totalCents: quote.totalCents });
    expect(order!.billing.documentType).toBe("consumidor_final");
    expect(order!.payments[0]).toMatchObject({ provider: "whatsapp", status: "pending" });
    expect(order!.statusHistory).toHaveLength(1);
    const v = await db.query.productVariants.findFirst({ where: eq(schema.productVariants.id, variantId) });
    expect(v!.stock).toBe(1);
    const cartLeft = await db.query.cartItems.findMany({ where: eq(schema.cartItems.cartId, jar.get("cart_id")!) });
    expect(cartLeft).toHaveLength(0);
  });

  it("no vende más de lo que hay", async () => {
    await newCart(variantId, 2);
    const res = await orders.placeOrder({ shippingMethod: "retiro", paymentMethod: "whatsapp" });
    expect(res).toMatchObject({ ok: false });
    expect((res as { error: string }).error).toMatch(/stock/);
  });

  it("el cliente ve su pedido y lo cancela: el stock vuelve", async () => {
    const mine = await orders.getMyOrder(orderNumber);
    const link = new URL(mine!.whatsappUrl!);
    expect(link.pathname).toBe("/593983500323");
    expect(link.searchParams.get("text")).toContain(`Pedido #${orderNumber}`);
    expect(link.searchParams.get("text")).toContain(`/pedido/${mine!.id}/nota.pdf`);
    expect(await orders.getOrderForPdf(mine!.id)).toMatchObject({ number: orderNumber, customerName: "Carla Cliente" });
    expect(await orders.getOrderForPdf(String(orderNumber))).toBeNull(); // el número visible no da acceso
    expect(mine!.internalNote).toBeUndefined();
    expect(mine?.canCancel).toBe(true);
    expect(await orders.cancelMyOrder(orderNumber)).toEqual({ ok: true });
    expect((await orders.getMyOrder(orderNumber))!.whatsappUrl).toBeNull();
    const v = await db.query.productVariants.findFirst({ where: eq(schema.productVariants.id, variantId) });
    expect(v!.stock).toBe(3);
  });

  it("Payphone: prepara el cobro, confirma al volver y marca pagado", async () => {
    await newCart(variantId, 1);
    // La tienda ya no ofrece tarjeta: el pedido se crea por WhatsApp y el cobro se prepara aparte.
    expect(await orders.placeOrder({ shippingMethod: "retiro", paymentMethod: "payphone" })).toMatchObject({ ok: false });
    const res = await orders.placeOrder({ shippingMethod: "retiro", paymentMethod: "whatsapp", billing: { documentType: "cedula", documentNumber: "1712345678", name: "Carla Cliente" } });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    const created = await db.query.orders.findFirst({ where: eq(schema.orders.number, res.number) });
    expect(await payments.startPayphonePayment({ orderId: created!.id, email: customerEmail })).toBe("https://pay.payphone.test/card");
    const order = await db.query.orders.findFirst({ where: eq(schema.orders.number, res.number), with: { payments: true } });
    const attempt = order!.payments.find((p) => p.status === "pending")!;
    expect(payphoneAmount).toBe(order!.totalCents);

    const back = await payments.handlePayphoneReturn(stamp % 1_000_000_000, attempt.clientTransactionId);
    expect(back).toEqual({ status: "approved", orderNumber: res.number });
    const again = await payments.handlePayphoneReturn(stamp % 1_000_000_000, attempt.clientTransactionId);
    expect(again.status).toBe("approved"); // idempotente

    const paid = await db.query.orders.findFirst({ where: eq(schema.orders.id, order!.id), with: { payments: true } });
    expect(paid).toMatchObject({ status: "paid", paymentStatus: "paid" });
    expect(paid!.paidAt).not.toBeNull();
    expect(paid!.payments.find((p) => p.id === attempt.id)).toMatchObject({ status: "approved", authorizationCode: "AUT123", cardLast4: "4242" });
  });
});

describe("panel de administración", () => {
  let productId: string;

  it("crea, edita, ajusta stock y borra un producto", async () => {
    await signInAs(adminEmail);
    const created = await adminProducts.createProduct({
      name: `Perfume de prueba ${stamp}`,
      brand: "Prueba",
      status: "active",
      variants: [{ name: "50 ml", priceCents: 2999, initialStock: 5 }, { name: "100 ml", priceCents: 4599 }],
      images: [{ url: "/products/asad-edp.jpg" }],
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    productId = created.data.id;

    const edit = await adminProducts.getProductForEdit(productId);
    expect(edit!.variants).toHaveLength(2);
    expect(edit!.variants[0].sku).toMatch(/^PERFUME-DE-PRUEBA/);

    const updated = await adminProducts.updateProduct(productId, {
      name: `Perfume de prueba ${stamp}`,
      status: "active",
      variants: [{ id: edit!.variants[0].id, name: "50 ml", priceCents: 2799 }],
    });
    expect(updated.ok).toBe(true);
    const after = await adminProducts.getProductForEdit(productId);
    expect(after!.variants).toHaveLength(1);
    expect(after!.variants[0]).toMatchObject({ priceCents: 2799, stock: 5 });

    expect(await adminProducts.adjustStock({ variantId: after!.variants[0].id, delta: -10 })).toMatchObject({ ok: false });
    expect(await adminProducts.adjustStock({ variantId: after!.variants[0].id, delta: 3, reason: "restock" })).toEqual({ ok: true, data: { stock: 8 } });
    const moves = await adminProducts.listInventoryMovements(after!.variants[0].id);
    expect(moves.map((m) => m.reason)).toEqual(["restock", "initial"]);

    const list = await adminProducts.listProducts({ q: `${stamp}` });
    expect(list.total).toBe(1);

    expect(await adminProducts.deleteProduct(productId)).toEqual({ ok: true, data: { archivedInstead: false } });
    const audit = await db.query.auditLogs.findMany({ where: and(eq(schema.auditLogs.entityType, "product"), eq(schema.auditLogs.entityId, productId)) });
    expect(audit.map((a) => a.action).sort()).toEqual(["product.create", "product.delete", "product.update"]);
  });

  it("gestiona un pedido por WhatsApp de principio a fin", async () => {
    await signInAs(customerEmail);
    await newCart(variantId, 1);
    const res = await orders.placeOrder({ shippingMethod: "retiro", paymentMethod: "whatsapp" });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    const order = await db.query.orders.findFirst({ where: eq(schema.orders.number, res.number) });
    expect(order!.status).toBe("pending_payment");

    await signInAs(adminEmail);
    expect((await metrics.getDashboardStats()).todo.paymentsToConfirm).toBeGreaterThanOrEqual(1);
    expect(await adminOrders.confirmManualPayment(order!.id, "transferencia acordada por WhatsApp")).toMatchObject({ ok: true });
    expect(await adminOrders.updateOrderStatus(order!.id, { status: "delivered" })).toMatchObject({ ok: false }); // salto imposible
    expect(await adminOrders.updateOrderStatus(order!.id, { status: "preparing" })).toMatchObject({ ok: true });
    expect(await adminOrders.updateOrderStatus(order!.id, { status: "shipped", carrier: "Servientrega", trackingNumber: "SV123" })).toMatchObject({ ok: true });
    expect(await adminOrders.updateOrderStatus(order!.id, { status: "delivered" })).toMatchObject({ ok: true });

    const detail = await adminOrders.getOrder(order!.id);
    expect(detail).toMatchObject({ status: "delivered", paymentStatus: "paid", trackingNumber: "SV123" });
    expect(detail!.statusHistory.map((h) => h.toStatus)).toEqual(["pending_payment", "paid", "preparing", "shipped", "delivered"]);

    const list = await adminOrders.listOrders({ q: String(res.number) });
    expect(list.items[0]?.number).toBe(res.number);
  });

  it("caduca a los 7 días un pedido de WhatsApp sin pagar y devuelve el stock", async () => {
    await signInAs(customerEmail);
    await newCart(variantId, 1);
    const res = await orders.placeOrder({ shippingMethod: "retiro", paymentMethod: "whatsapp" });
    if (!res.ok) throw new Error(res.error);
    const status = async () => (await db.query.orders.findFirst({ where: eq(schema.orders.number, res.number) }))!.status;
    const day = 86_400_000;
    await orders.expireUnpaidOrders(new Date(Date.now() + 6 * day));
    expect(await status()).toBe("pending_payment");
    await orders.expireUnpaidOrders(new Date(Date.now() + 8 * day));
    expect(await status()).toBe("cancelled");
    await signInAs(adminEmail);
  });

  it("reembolso total de un pedido pagado", async () => {
    const paid = await db.query.orders.findFirst({ where: and(eq(schema.orders.userId, customerId), eq(schema.orders.status, "paid")) });
    expect(await adminOrders.registerRefund(paid!.id, { amountCents: paid!.totalCents + 1, reason: "test" })).toMatchObject({ ok: false });
    expect(await adminOrders.registerRefund(paid!.id, { amountCents: paid!.totalCents, reason: "Cliente devolvió el producto", restock: true })).toMatchObject({ ok: true });
    const after = await db.query.orders.findFirst({ where: eq(schema.orders.id, paid!.id) });
    expect(after).toMatchObject({ status: "refunded", paymentStatus: "refunded" });
  });

  it("clientes y roles", async () => {
    const list = await adminCustomers.listCustomers({ q: customerEmail });
    expect(list.items[0]).toMatchObject({ email: customerEmail, role: "customer" });
    expect(list.items[0].orderCount).toBeGreaterThanOrEqual(3);
    const admin = await db.query.users.findFirst({ where: eq(schema.users.email, adminEmail) });
    expect(await adminCustomers.setUserRole(admin!.id, "customer")).toMatchObject({ ok: false });
    expect(await adminCustomers.setUserRole(customerId, "support")).toMatchObject({ ok: true });
    expect(await adminCustomers.setUserRole(customerId, "customer")).toMatchObject({ ok: true });
  });

  it("métricas del panel", async () => {
    const stats = await metrics.getDashboardStats(metrics.lastDays(1));
    expect(stats.sales.orders).toBeGreaterThanOrEqual(1);
    expect(stats.sales.revenueCents).toBeGreaterThan(0);
    expect(stats.revenueByDay.length).toBeGreaterThanOrEqual(1);
    expect(stats.topProducts.length).toBeGreaterThanOrEqual(1);
    expect(stats.todo).toHaveProperty("ordersToShip");
  });
});

describe("soporte", () => {
  it("cliente abre consulta, soporte responde con nota interna y respuesta visible", async () => {
    await signInAs(customerEmail);
    const created = await support.createTicket({ subject: "¿Cuándo llega mi pedido?", message: "Hola, quería saber el estado.", category: "shipping" });
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    const mine = await support.getMyTicket(created.data.number);

    await signInAs(adminEmail);
    const queue = await support.listTickets({ status: "active" });
    expect(queue.items.some((t) => t.number === created.data.number)).toBe(true);
    expect(await support.replyToTicket(mine!.id, "Revisar con bodega", { internal: true })).toMatchObject({ ok: true });
    expect(await support.replyToTicket(mine!.id, "Sale mañana por Servientrega.")).toMatchObject({ ok: true });
    const staffView = await support.getTicket(mine!.id);
    expect(staffView).toMatchObject({ status: "waiting_customer" });
    expect(staffView!.assignee?.name).toBe("Ana Admin");
    expect(staffView!.messages).toHaveLength(3);

    await signInAs(customerEmail);
    const customerView = await support.getMyTicket(created.data.number);
    expect(customerView!.messages.map((m) => m.body)).toEqual(["Hola, quería saber el estado.", "Sale mañana por Servientrega."]);
    expect(await support.replyToMyTicket(created.data.number, "¡Gracias!")).toMatchObject({ ok: true });
    expect((await support.getMyTicket(created.data.number))!.status).toBe("waiting_support");
    await expect(support.listTickets()).rejects.toThrow("NOT_FOUND");

    await signInAs(adminEmail);
    expect(await support.setTicketStatus(mine!.id, "closed")).toMatchObject({ ok: true });
    await signInAs(customerEmail);
    expect(await support.replyToMyTicket(created.data.number, "otra cosa")).toMatchObject({ ok: false });
  });
});
