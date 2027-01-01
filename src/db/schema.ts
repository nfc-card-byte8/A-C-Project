import { relations, sql } from "drizzle-orm";
import {
  type AnyPgColumn,
  bigint,
  boolean,
  check,
  customType,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

/**
 * Esquema de la tienda A/C Project.
 *
 * Reglas de diseño:
 * - La tienda vende en Ecuador, en dólares (USD). IVA general 15 %.
 * - El dinero se guarda SIEMPRE en centavos (integer) para evitar errores de coma flotante.
 * - El producto es la ficha comercial; la variante (SKU) es lo que se vende y lleva precio y stock.
 *   Un producto sin tallas/colores tiene una única variante.
 * - La marca tiene columna propia (filtro y búsqueda). Los atributos que dependen de la categoría
 *   (género y concentración en perfumes, formato, etc.) van en `attributes` (jsonb).
 * - Los pedidos copian (snapshot) nombre, SKU, precio, dirección y datos de facturación:
 *   un pedido no cambia si luego cambia el catálogo o el perfil del cliente.
 * - Autenticación: Better Auth con el adaptador de Drizzle (`provider: "pg"`, `usePlural: true`)
 *   y el plugin `admin`. Las tablas users/sessions/accounts/verifications/rate_limits siguen
 *   su esquema (ids de texto que genera Better Auth). Los nombres de las propiedades TS
 *   (emailVerified, expiresAt…) son los que Better Auth espera; no los renombres.
 * - Roles: un único rol por usuario (customer | support | admin). No uses roles múltiples
 *   separados por comas del plugin admin: la columna es un enum.
 * - Nada que tenga historial se borra en cascada desde el usuario (pedidos, pagos, tickets,
 *   auditoría): para dar de baja a un cliente se le banea o se anonimiza.
 */

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
};

const createdAt = timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

/** tsvector de PostgreSQL (solo lectura: lo calcula la base de datos). */
const tsvector = customType<{ data: string }>({ dataType: () => "tsvector" });

/* ───────────────────────────── Enums ───────────────────────────── */

export const userRole = pgEnum("user_role", ["customer", "support", "admin"]);

/** Tipos de identificación de Ecuador para facturación (SRI). */
export const documentType = pgEnum("document_type", ["cedula", "ruc", "pasaporte", "consumidor_final"]);

export const productStatus = pgEnum("product_status", ["draft", "active", "archived"]);

export const orderStatus = pgEnum("order_status", [
  "pending_payment",
  "paid",
  "preparing",
  "shipped",
  "delivered",
  "cancelled",
  "refunded",
]);

/** Estado del cobro del pedido, resumen de sus pagos (lo mantiene el backend). */
export const orderPaymentStatus = pgEnum("order_payment_status", [
  "unpaid",
  "paid",
  "partially_refunded",
  "refunded",
  "failed",
]);

export const paymentProvider = pgEnum("payment_provider", [
  "payphone",
  "kushki",
  "datafast",
  "bank_transfer",
  "cash_on_delivery",
  "whatsapp",
]);

export const paymentStatus = pgEnum("payment_status", ["pending", "approved", "rejected", "cancelled", "refunded"]);

export const refundStatus = pgEnum("refund_status", ["pending", "completed", "failed"]);

export const inventoryReason = pgEnum("inventory_reason", [
  "initial",
  "restock",
  "order",
  "cancel",
  "return",
  "manual_adjust",
]);

export const couponType = pgEnum("coupon_type", ["percent", "fixed"]);

export const reviewStatus = pgEnum("review_status", ["pending", "approved", "rejected"]);

export const ticketStatus = pgEnum("ticket_status", [
  "open",
  "waiting_support",
  "waiting_customer",
  "resolved",
  "closed",
]);

export const ticketPriority = pgEnum("ticket_priority", ["low", "normal", "high", "urgent"]);

export const ticketCategory = pgEnum("ticket_category", [
  "order",
  "payment",
  "shipping",
  "product",
  "return",
  "account",
  "other",
]);

export const emailStatus = pgEnum("email_status", ["queued", "sent", "failed"]);

/* ──────────────────── Autenticación (Better Auth) ──────────────────── */

export const users = pgTable(
  "users",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    email: text("email").notNull().unique(),
    emailVerified: boolean("email_verified").notNull().default(false),
    image: text("image"),
    // Plugin admin de Better Auth
    role: userRole("role").notNull().default("customer"),
    banned: boolean("banned").notNull().default(false),
    banReason: text("ban_reason"),
    banExpires: timestamp("ban_expires", { withTimezone: true }),
    // Perfil de cliente (campos adicionales de Better Auth: user.additionalFields)
    phone: text("phone"),
    documentType: documentType("document_type"),
    documentNumber: text("document_number"),
    marketingOptIn: boolean("marketing_opt_in").notNull().default(false),
    ...timestamps,
  },
  (t) => [index("users_role_idx").on(t.role), index("users_created_idx").on(t.createdAt)],
);

export const sessions = pgTable(
  "sessions",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    token: text("token").notNull().unique(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    /** Plugin admin: id del admin que está suplantando a este usuario. */
    impersonatedBy: text("impersonated_by"),
    ...timestamps,
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

export const accounts = pgTable(
  "accounts",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true }),
    scope: text("scope"),
    /** Hash de la contraseña (email + contraseña). Nunca en claro. */
    password: text("password"),
    ...timestamps,
  },
  (t) => [index("accounts_user_idx").on(t.userId)],
);

export const verifications = pgTable(
  "verifications",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    ...timestamps,
  },
  (t) => [index("verifications_identifier_idx").on(t.identifier)],
);

/** Límite de peticiones de Better Auth (`rateLimit.storage: "database"`). */
export const rateLimits = pgTable("rate_limits", {
  id: text("id").primaryKey(),
  key: text("key").notNull().unique(),
  count: integer("count").notNull(),
  lastRequest: bigint("last_request", { mode: "number" }).notNull(),
});

/* ───────────────────────── Perfil del cliente ───────────────────────── */

/** Direcciones guardadas del cliente (formato Ecuador: provincia, ciudad/cantón, referencia). */
export const addresses = pgTable(
  "addresses",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    label: text("label").notNull().default("Casa"),
    recipientName: text("recipient_name").notNull(),
    phone: text("phone").notNull(),
    province: text("province").notNull(),
    city: text("city").notNull(),
    parish: text("parish"),
    /** Calle principal y número. */
    line1: text("line1").notNull(),
    /** Calle secundaria, edificio, piso… */
    line2: text("line2"),
    /** Referencia para el repartidor ("frente al parque…"). */
    reference: text("reference"),
    postalCode: text("postal_code"),
    isDefault: boolean("is_default").notNull().default(false),
    ...timestamps,
  },
  (t) => [
    index("addresses_user_idx").on(t.userId),
    uniqueIndex("addresses_one_default_per_user_uq").on(t.userId).where(sql`${t.isDefault}`),
  ],
);

export const wishlistItems = pgTable(
  "wishlist_items",
  {
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    createdAt,
  },
  (t) => [uniqueIndex("wishlist_user_product_uq").on(t.userId, t.productId), index("wishlist_product_idx").on(t.productId)],
);

/* ───────────────────────────── Catálogo ───────────────────────────── */

export const categories = pgTable("categories", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  description: text("description"),
  parentId: uuid("parent_id").references((): AnyPgColumn => categories.id, { onDelete: "set null" }),
  position: integer("position").notNull().default(0),
  ...timestamps,
});

export const products = pgTable(
  "products",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull().unique(),
    name: text("name").notNull(),
    brand: text("brand").notNull().default(""),
    description: text("description").notNull().default(""),
    status: productStatus("status").notNull().default("draft"),
    categoryId: uuid("category_id").references(() => categories.id, { onDelete: "set null" }),
    attributes: jsonb("attributes").$type<Record<string, string | number | boolean>>().notNull().default({}),
    featured: boolean("featured").notNull().default(false),
    /** Búsqueda a texto completo en español, sin acentos. La calcula PostgreSQL. */
    searchVector: tsvector("search_vector").generatedAlwaysAs(
      sql`setweight(to_tsvector('spanish', public.immutable_unaccent(coalesce(name, ''))), 'A') || setweight(to_tsvector('spanish', public.immutable_unaccent(coalesce(brand, ''))), 'A') || setweight(to_tsvector('spanish', public.immutable_unaccent(coalesce(description, ''))), 'C')`,
    ),
    ...timestamps,
  },
  (t) => [
    index("products_category_idx").on(t.categoryId),
    index("products_status_idx").on(t.status),
    index("products_brand_idx").on(t.brand),
    index("products_search_idx").using("gin", t.searchVector),
    // Autocompletado / erratas: WHERE public.immutable_unaccent(lower(name || ' ' || brand)) % 'texto'
    index("products_name_trgm_idx").using(
      "gin",
      sql`public.immutable_unaccent(lower(${t.name} || ' ' || ${t.brand})) gin_trgm_ops`,
    ),
  ],
);

export const productVariants = pgTable(
  "product_variants",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    sku: text("sku").notNull().unique(),
    name: text("name").notNull().default("Estándar"),
    options: jsonb("options").$type<Record<string, string>>().notNull().default({}),
    priceCents: integer("price_cents").notNull(),
    compareAtPriceCents: integer("compare_at_price_cents"),
    /** Coste de compra (uso interno, nunca se muestra al cliente). Puede estar en otra divisa. */
    costCents: integer("cost_cents"),
    costCurrency: text("cost_currency"),
    stock: integer("stock").notNull().default(0),
    /** Umbral para avisar en el panel de admin de que queda poco stock. */
    lowStockThreshold: integer("low_stock_threshold").notNull().default(2),
    position: integer("position").notNull().default(0),
    ...timestamps,
  },
  (t) => [
    index("variants_product_idx").on(t.productId),
    check("variants_price_non_negative", sql`${t.priceCents} >= 0`),
    check("variants_stock_non_negative", sql`${t.stock} >= 0`),
  ],
);

export const productImages = pgTable(
  "product_images",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    url: text("url").notNull(),
    alt: text("alt").notNull().default(""),
    position: integer("position").notNull().default(0),
  },
  (t) => [index("images_product_idx").on(t.productId)],
);

/** Registro de cada cambio de stock. stock_after permite reconstruir y auditar el inventario. */
export const inventoryMovements = pgTable(
  "inventory_movements",
  {
    id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
    variantId: uuid("variant_id")
      .notNull()
      .references(() => productVariants.id, { onDelete: "cascade" }),
    /** Positivo entra, negativo sale. */
    quantityDelta: integer("quantity_delta").notNull(),
    stockAfter: integer("stock_after").notNull(),
    reason: inventoryReason("reason").notNull(),
    orderId: uuid("order_id").references(() => orders.id, { onDelete: "set null" }),
    /** Quién hizo el cambio (null = sistema). */
    actorId: text("actor_id").references(() => users.id, { onDelete: "set null" }),
    note: text("note"),
    createdAt,
  },
  (t) => [
    index("inventory_variant_created_idx").on(t.variantId, t.createdAt.desc()),
    index("inventory_order_idx").on(t.orderId),
    check("inventory_delta_not_zero", sql`${t.quantityDelta} <> 0`),
  ],
);

export const productReviews = pgTable(
  "product_reviews",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    /** Pedido que demuestra la compra ("compra verificada"). */
    orderId: uuid("order_id").references(() => orders.id, { onDelete: "set null" }),
    rating: smallint("rating").notNull(),
    title: text("title"),
    body: text("body").notNull().default(""),
    status: reviewStatus("status").notNull().default("pending"),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("reviews_product_user_uq").on(t.productId, t.userId),
    index("reviews_product_status_idx").on(t.productId, t.status),
    check("reviews_rating_range", sql`${t.rating} BETWEEN 1 AND 5`),
  ],
);

/* ───────────────────────────── Carrito ───────────────────────────── */

export const carts = pgTable(
  "carts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** null = carrito anónimo (cookie). Al iniciar sesión se asocia al usuario. */
    userId: text("user_id").references(() => users.id, { onDelete: "cascade" }),
    ...timestamps,
  },
  (t) => [index("carts_user_idx").on(t.userId), index("carts_updated_idx").on(t.updatedAt)],
);

export const cartItems = pgTable(
  "cart_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    cartId: uuid("cart_id")
      .notNull()
      .references(() => carts.id, { onDelete: "cascade" }),
    variantId: uuid("variant_id")
      .notNull()
      .references(() => productVariants.id, { onDelete: "cascade" }),
    quantity: integer("quantity").notNull(),
  },
  (t) => [
    uniqueIndex("cart_items_cart_variant_uq").on(t.cartId, t.variantId),
    check("cart_items_quantity_positive", sql`${t.quantity} > 0`),
  ],
);

/* ──────────────────────── Envíos y cupones ──────────────────────── */

export const shippingMethods = pgTable("shipping_methods", {
  id: uuid("id").primaryKey().defaultRandom(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  /** Precio base; se puede sobrescribir por provincia en shipping_rates. */
  priceCents: integer("price_cents").notNull().default(0),
  /** Envío gratis a partir de este subtotal (null = nunca). */
  freeOverCents: integer("free_over_cents"),
  minDays: integer("min_days"),
  maxDays: integer("max_days"),
  /** Retiro en tienda: no pide dirección. */
  requiresAddress: boolean("requires_address").notNull().default(true),
  active: boolean("active").notNull().default(true),
  position: integer("position").notNull().default(0),
  ...timestamps,
});

/** Tarifa por provincia (p. ej. Galápagos más cara). */
export const shippingRates = pgTable(
  "shipping_rates",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    methodId: uuid("method_id")
      .notNull()
      .references(() => shippingMethods.id, { onDelete: "cascade" }),
    province: text("province").notNull(),
    priceCents: integer("price_cents").notNull(),
  },
  (t) => [uniqueIndex("shipping_rates_method_province_uq").on(t.methodId, t.province)],
);

export const coupons = pgTable(
  "coupons",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** Se guarda en MAYÚSCULAS. */
    code: text("code").notNull().unique(),
    type: couponType("type").notNull(),
    /** percent: 1-100. fixed: centavos. */
    value: integer("value").notNull(),
    minSubtotalCents: integer("min_subtotal_cents").notNull().default(0),
    maxRedemptions: integer("max_redemptions"),
    maxRedemptionsPerUser: integer("max_redemptions_per_user").default(1),
    startsAt: timestamp("starts_at", { withTimezone: true }),
    endsAt: timestamp("ends_at", { withTimezone: true }),
    active: boolean("active").notNull().default(true),
    ...timestamps,
  },
  (t) => [
    check("coupons_value_positive", sql`${t.value} > 0`),
    check("coupons_percent_range", sql`${t.type} <> 'percent' OR ${t.value} <= 100`),
    check("coupons_code_upper", sql`${t.code} = upper(${t.code})`),
  ],
);

export const couponRedemptions = pgTable(
  "coupon_redemptions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    couponId: uuid("coupon_id")
      .notNull()
      .references(() => coupons.id, { onDelete: "restrict" }),
    orderId: uuid("order_id")
      .notNull()
      .unique()
      .references(() => orders.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    discountCents: integer("discount_cents").notNull(),
    createdAt,
  },
  (t) => [index("coupon_redemptions_coupon_user_idx").on(t.couponId, t.userId)],
);

/* ───────────────────────────── Pedidos ───────────────────────────── */

export type ShippingAddressSnapshot = {
  recipientName: string;
  phone: string;
  province: string;
  city: string;
  parish?: string;
  line1: string;
  line2?: string;
  reference?: string;
  postalCode?: string;
  country: "EC";
};

export type BillingSnapshot = {
  documentType: "cedula" | "ruc" | "pasaporte" | "consumidor_final";
  /** Vacío o 9999999999999 para consumidor final. */
  documentNumber: string;
  /** Nombre o razón social. */
  name: string;
  email: string;
  phone?: string;
  address?: string;
};

export const orders = pgTable(
  "orders",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** Número visible para el cliente y soporte (#1000, #1001…). */
    number: integer("number").generatedAlwaysAsIdentity({ startWith: 1000 }).notNull().unique(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    status: orderStatus("status").notNull().default("pending_payment"),
    paymentStatus: orderPaymentStatus("payment_status").notNull().default("unpaid"),
    email: text("email").notNull(),
    phone: text("phone"),
    shippingAddress: jsonb("shipping_address").$type<ShippingAddressSnapshot>(),
    billing: jsonb("billing").$type<BillingSnapshot>().notNull(),
    shippingMethodId: uuid("shipping_method_id").references(() => shippingMethods.id, { onDelete: "set null" }),
    shippingMethodName: text("shipping_method_name"),
    /** Suma de líneas (precio unitario × cantidad). */
    subtotalCents: integer("subtotal_cents").notNull(),
    discountCents: integer("discount_cents").notNull().default(0),
    shippingCents: integer("shipping_cents").notNull().default(0),
    /** IVA del pedido. */
    taxCents: integer("tax_cents").notNull().default(0),
    /** Tipo de IVA aplicado en puntos básicos (1500 = 15 %), por si cambia en el futuro. */
    taxRateBps: integer("tax_rate_bps").notNull().default(1500),
    totalCents: integer("total_cents").notNull(),
    currency: text("currency").notNull().default("USD"),
    couponCode: text("coupon_code"),
    customerNote: text("customer_note"),
    /** Nota interna del equipo; el cliente no la ve. */
    internalNote: text("internal_note"),
    carrier: text("carrier"),
    trackingNumber: text("tracking_number"),
    placedAt: timestamp("placed_at", { withTimezone: true }).notNull().defaultNow(),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    shippedAt: timestamp("shipped_at", { withTimezone: true }),
    deliveredAt: timestamp("delivered_at", { withTimezone: true }),
    cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
    cancelReason: text("cancel_reason"),
    ...timestamps,
  },
  (t) => [
    index("orders_user_placed_idx").on(t.userId, t.placedAt.desc()),
    index("orders_status_placed_idx").on(t.status, t.placedAt.desc()),
    index("orders_placed_idx").on(t.placedAt.desc()),
    index("orders_email_idx").on(t.email),
    check(
      "orders_amounts_non_negative",
      sql`${t.subtotalCents} >= 0 AND ${t.discountCents} >= 0 AND ${t.shippingCents} >= 0 AND ${t.taxCents} >= 0 AND ${t.totalCents} >= 0`,
    ),
  ],
);

export const orderItems = pgTable(
  "order_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    variantId: uuid("variant_id").references(() => productVariants.id, { onDelete: "set null" }),
    productId: uuid("product_id").references(() => products.id, { onDelete: "set null" }),
    productName: text("product_name").notNull(),
    variantName: text("variant_name").notNull(),
    sku: text("sku").notNull(),
    imageUrl: text("image_url"),
    unitPriceCents: integer("unit_price_cents").notNull(),
    quantity: integer("quantity").notNull(),
    lineTotalCents: integer("line_total_cents").notNull(),
  },
  (t) => [
    index("order_items_order_idx").on(t.orderId),
    index("order_items_variant_idx").on(t.variantId),
    check("order_items_quantity_positive", sql`${t.quantity} > 0`),
    check("order_items_price_non_negative", sql`${t.unitPriceCents} >= 0`),
  ],
);

/** Historial de cambios de estado (línea de tiempo del pedido en cliente, soporte y admin). */
export const orderStatusHistory = pgTable(
  "order_status_history",
  {
    id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    fromStatus: orderStatus("from_status"),
    toStatus: orderStatus("to_status").notNull(),
    /** null = sistema (p. ej. webhook de la pasarela). */
    actorId: text("actor_id").references(() => users.id, { onDelete: "set null" }),
    note: text("note"),
    createdAt,
  },
  (t) => [index("order_status_history_order_idx").on(t.orderId, t.createdAt)],
);

/* ───────────────────────────── Pagos ───────────────────────────── */

/** Un intento de cobro. Un pedido puede tener varios (rechazado y luego aprobado). */
export const payments = pgTable(
  "payments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "restrict" }),
    provider: paymentProvider("provider").notNull(),
    status: paymentStatus("status").notNull().default("pending"),
    amountCents: integer("amount_cents").notNull(),
    currency: text("currency").notNull().default("USD"),
    /** Id propio por intento (Payphone: clientTransactionId, máx. 50 caracteres). */
    clientTransactionId: varchar("client_transaction_id", { length: 50 }).notNull().unique(),
    providerTransactionId: text("provider_transaction_id"),
    authorizationCode: text("authorization_code"),
    cardBrand: text("card_brand"),
    cardLast4: varchar("card_last4", { length: 4 }),
    errorMessage: text("error_message"),
    /** Respuesta completa de la pasarela (sin datos de tarjeta completos). */
    rawResponse: jsonb("raw_response"),
    approvedAt: timestamp("approved_at", { withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    index("payments_order_idx").on(t.orderId),
    index("payments_status_created_idx").on(t.status, t.createdAt.desc()),
    uniqueIndex("payments_provider_tx_uq")
      .on(t.provider, t.providerTransactionId)
      .where(sql`${t.providerTransactionId} IS NOT NULL`),
    check("payments_amount_positive", sql`${t.amountCents} > 0`),
  ],
);

export const refunds = pgTable(
  "refunds",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    paymentId: uuid("payment_id")
      .notNull()
      .references(() => payments.id, { onDelete: "restrict" }),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "restrict" }),
    amountCents: integer("amount_cents").notNull(),
    reason: text("reason").notNull(),
    status: refundStatus("status").notNull().default("pending"),
    providerRefundId: text("provider_refund_id"),
    rawResponse: jsonb("raw_response"),
    createdBy: text("created_by").references(() => users.id, { onDelete: "set null" }),
    ...timestamps,
  },
  (t) => [
    index("refunds_order_idx").on(t.orderId),
    index("refunds_payment_idx").on(t.paymentId),
    check("refunds_amount_positive", sql`${t.amountCents} > 0`),
  ],
);

/* ───────────────────────── Soporte técnico ───────────────────────── */

export const supportTickets = pgTable(
  "support_tickets",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** Número visible (#1000, #1001…). */
    number: integer("number").generatedAlwaysAsIdentity({ startWith: 1000 }).notNull().unique(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    orderId: uuid("order_id").references(() => orders.id, { onDelete: "set null" }),
    subject: text("subject").notNull(),
    category: ticketCategory("category").notNull().default("other"),
    priority: ticketPriority("priority").notNull().default("normal"),
    status: ticketStatus("status").notNull().default("open"),
    /** Agente de soporte asignado. */
    assignedTo: text("assigned_to").references(() => users.id, { onDelete: "set null" }),
    lastMessageAt: timestamp("last_message_at", { withTimezone: true }).notNull().defaultNow(),
    resolvedAt: timestamp("resolved_at", { withTimezone: true }),
    closedAt: timestamp("closed_at", { withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    index("tickets_user_idx").on(t.userId, t.lastMessageAt.desc()),
    index("tickets_queue_idx").on(t.status, t.priority, t.lastMessageAt.desc()),
    index("tickets_assigned_idx").on(t.assignedTo, t.status),
    index("tickets_order_idx").on(t.orderId),
  ],
);

export type TicketAttachment = { url: string; name: string; contentType: string; sizeBytes: number };

export const ticketMessages = pgTable(
  "ticket_messages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ticketId: uuid("ticket_id")
      .notNull()
      .references(() => supportTickets.id, { onDelete: "cascade" }),
    /** null = mensaje automático del sistema. */
    authorId: text("author_id").references(() => users.id, { onDelete: "set null" }),
    body: text("body").notNull(),
    /** Nota interna del equipo: el cliente nunca la ve. */
    isInternal: boolean("is_internal").notNull().default(false),
    attachments: jsonb("attachments").$type<TicketAttachment[]>().notNull().default([]),
    createdAt,
  },
  (t) => [index("ticket_messages_ticket_idx").on(t.ticketId, t.createdAt)],
);

/* ─────────────────────── Auditoría y correo ─────────────────────── */

/**
 * Registro de auditoría para el panel de admin: quién hizo qué y cuándo.
 * Solo se inserta; nunca se actualiza ni se borra desde la aplicación.
 * action: "<entidad>.<verbo>", p. ej. "product.update", "order.status_change", "user.role_change".
 */
export const auditLogs = pgTable(
  "audit_logs",
  {
    id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
    actorId: text("actor_id").references(() => users.id, { onDelete: "set null" }),
    /** Rol del actor en ese momento (se conserva aunque luego cambie o se borre). */
    actorRole: userRole("actor_role"),
    action: text("action").notNull(),
    entityType: text("entity_type").notNull(),
    entityId: text("entity_id"),
    before: jsonb("before"),
    after: jsonb("after"),
    metadata: jsonb("metadata"),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    createdAt,
  },
  (t) => [
    index("audit_entity_idx").on(t.entityType, t.entityId, t.createdAt.desc()),
    index("audit_actor_idx").on(t.actorId, t.createdAt.desc()),
    index("audit_action_idx").on(t.action, t.createdAt.desc()),
    index("audit_created_idx").on(t.createdAt.desc()),
  ],
);

export const emailLog = pgTable(
  "email_log",
  {
    id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
    to: text("to").notNull(),
    template: text("template").notNull(),
    subject: text("subject"),
    status: emailStatus("status").notNull().default("queued"),
    providerMessageId: text("provider_message_id"),
    error: text("error"),
    userId: text("user_id").references(() => users.id, { onDelete: "set null" }),
    orderId: uuid("order_id").references(() => orders.id, { onDelete: "set null" }),
    ...timestamps,
  },
  (t) => [
    index("email_log_to_idx").on(t.to, t.createdAt.desc()),
    index("email_log_status_idx").on(t.status, t.createdAt.desc()),
    index("email_log_order_idx").on(t.orderId),
  ],
);

/* ───────────────────────────── Relaciones ───────────────────────────── */

export const usersRelations = relations(users, ({ many }) => ({
  sessions: many(sessions),
  accounts: many(accounts),
  addresses: many(addresses),
  orders: many(orders),
  carts: many(carts),
  wishlist: many(wishlistItems),
  reviews: many(productReviews),
  tickets: many(supportTickets, { relationName: "ticketCustomer" }),
  assignedTickets: many(supportTickets, { relationName: "ticketAssignee" }),
}));

export const sessionsRelations = relations(sessions, ({ one }) => ({
  user: one(users, { fields: [sessions.userId], references: [users.id] }),
}));

export const accountsRelations = relations(accounts, ({ one }) => ({
  user: one(users, { fields: [accounts.userId], references: [users.id] }),
}));

export const addressesRelations = relations(addresses, ({ one }) => ({
  user: one(users, { fields: [addresses.userId], references: [users.id] }),
}));

export const wishlistItemsRelations = relations(wishlistItems, ({ one }) => ({
  user: one(users, { fields: [wishlistItems.userId], references: [users.id] }),
  product: one(products, { fields: [wishlistItems.productId], references: [products.id] }),
}));

export const categoriesRelations = relations(categories, ({ one, many }) => ({
  parent: one(categories, { fields: [categories.parentId], references: [categories.id], relationName: "subcategories" }),
  children: many(categories, { relationName: "subcategories" }),
  products: many(products),
}));

export const productsRelations = relations(products, ({ one, many }) => ({
  category: one(categories, { fields: [products.categoryId], references: [categories.id] }),
  variants: many(productVariants),
  images: many(productImages),
  reviews: many(productReviews),
}));

export const productVariantsRelations = relations(productVariants, ({ one, many }) => ({
  product: one(products, { fields: [productVariants.productId], references: [products.id] }),
  inventoryMovements: many(inventoryMovements),
}));

export const productImagesRelations = relations(productImages, ({ one }) => ({
  product: one(products, { fields: [productImages.productId], references: [products.id] }),
}));

export const inventoryMovementsRelations = relations(inventoryMovements, ({ one }) => ({
  variant: one(productVariants, { fields: [inventoryMovements.variantId], references: [productVariants.id] }),
  order: one(orders, { fields: [inventoryMovements.orderId], references: [orders.id] }),
  actor: one(users, { fields: [inventoryMovements.actorId], references: [users.id] }),
}));

export const productReviewsRelations = relations(productReviews, ({ one }) => ({
  product: one(products, { fields: [productReviews.productId], references: [products.id] }),
  user: one(users, { fields: [productReviews.userId], references: [users.id] }),
  order: one(orders, { fields: [productReviews.orderId], references: [orders.id] }),
}));

export const cartsRelations = relations(carts, ({ one, many }) => ({
  user: one(users, { fields: [carts.userId], references: [users.id] }),
  items: many(cartItems),
}));

export const cartItemsRelations = relations(cartItems, ({ one }) => ({
  cart: one(carts, { fields: [cartItems.cartId], references: [carts.id] }),
  variant: one(productVariants, { fields: [cartItems.variantId], references: [productVariants.id] }),
}));

export const shippingMethodsRelations = relations(shippingMethods, ({ many }) => ({
  rates: many(shippingRates),
}));

export const shippingRatesRelations = relations(shippingRates, ({ one }) => ({
  method: one(shippingMethods, { fields: [shippingRates.methodId], references: [shippingMethods.id] }),
}));

export const couponsRelations = relations(coupons, ({ many }) => ({ redemptions: many(couponRedemptions) }));

export const couponRedemptionsRelations = relations(couponRedemptions, ({ one }) => ({
  coupon: one(coupons, { fields: [couponRedemptions.couponId], references: [coupons.id] }),
  order: one(orders, { fields: [couponRedemptions.orderId], references: [orders.id] }),
  user: one(users, { fields: [couponRedemptions.userId], references: [users.id] }),
}));

export const ordersRelations = relations(orders, ({ one, many }) => ({
  user: one(users, { fields: [orders.userId], references: [users.id] }),
  shippingMethod: one(shippingMethods, { fields: [orders.shippingMethodId], references: [shippingMethods.id] }),
  items: many(orderItems),
  statusHistory: many(orderStatusHistory),
  payments: many(payments),
  refunds: many(refunds),
  tickets: many(supportTickets),
}));

export const orderItemsRelations = relations(orderItems, ({ one }) => ({
  order: one(orders, { fields: [orderItems.orderId], references: [orders.id] }),
  variant: one(productVariants, { fields: [orderItems.variantId], references: [productVariants.id] }),
  product: one(products, { fields: [orderItems.productId], references: [products.id] }),
}));

export const orderStatusHistoryRelations = relations(orderStatusHistory, ({ one }) => ({
  order: one(orders, { fields: [orderStatusHistory.orderId], references: [orders.id] }),
  actor: one(users, { fields: [orderStatusHistory.actorId], references: [users.id] }),
}));

export const paymentsRelations = relations(payments, ({ one, many }) => ({
  order: one(orders, { fields: [payments.orderId], references: [orders.id] }),
  refunds: many(refunds),
}));

export const refundsRelations = relations(refunds, ({ one }) => ({
  payment: one(payments, { fields: [refunds.paymentId], references: [payments.id] }),
  order: one(orders, { fields: [refunds.orderId], references: [orders.id] }),
  createdByUser: one(users, { fields: [refunds.createdBy], references: [users.id] }),
}));

export const supportTicketsRelations = relations(supportTickets, ({ one, many }) => ({
  user: one(users, { fields: [supportTickets.userId], references: [users.id], relationName: "ticketCustomer" }),
  assignee: one(users, {
    fields: [supportTickets.assignedTo],
    references: [users.id],
    relationName: "ticketAssignee",
  }),
  order: one(orders, { fields: [supportTickets.orderId], references: [orders.id] }),
  messages: many(ticketMessages),
}));

export const ticketMessagesRelations = relations(ticketMessages, ({ one }) => ({
  ticket: one(supportTickets, { fields: [ticketMessages.ticketId], references: [supportTickets.id] }),
  author: one(users, { fields: [ticketMessages.authorId], references: [users.id] }),
}));

export const auditLogsRelations = relations(auditLogs, ({ one }) => ({
  actor: one(users, { fields: [auditLogs.actorId], references: [users.id] }),
}));

export const emailLogRelations = relations(emailLog, ({ one }) => ({
  user: one(users, { fields: [emailLog.userId], references: [users.id] }),
  order: one(orders, { fields: [emailLog.orderId], references: [orders.id] }),
}));
