# Base de datos

PostgreSQL 16 + Drizzle ORM. Esquema en `src/db/schema.ts`, migraciones en `drizzle/`.
**Solo el equipo de base de datos genera migraciones** (`pnpm db:generate`); el resto pide los cambios.

## Proveedor en producción: Neon (región AWS São Paulo, `aws-sa-east-1`)

- Se crea desde Vercel → Storage → Neon (Vercel Marketplace): rellena `DATABASE_URL` sola.
- Rama de base de datos por cada preview de Vercel: las migraciones se prueban sin tocar producción.
- São Paulo es la región más cercana a Ecuador en Neon.
- Usa la cadena **con pooler** (`-pooler` en el host) para la app; `prepare: false` ya está en `src/db/client.ts`.
  Para `pnpm db:migrate` vale la directa o la del pooler.
- Supabase también sirve (es PostgreSQL con `unaccent` y `pg_trgm`); el esquema no depende de nada propio de Neon.

## Convenciones

- Dinero en **centavos** (`integer`), USD. IVA en `orders.tax_cents`, tipo en `orders.tax_rate_bps` (1500 = 15 %).
- Fechas `timestamptz`. Ids `uuid`, salvo tablas de Better Auth (`text`, los genera Better Auth)
  y registros de alto volumen (`bigint` identity: auditoría, inventario, historial, correo).
- Pedidos y tickets tienen `number` visible (desde 1000).
- Los pedidos guardan snapshot de líneas, dirección (`shipping_address`) y facturación (`billing`).
- Nada con historial se borra en cascada desde el usuario (`orders`, `payments`, `support_tickets` usan `restrict`).
- Provincias de Ecuador e IVA: `src/db/ecuador.ts`.

## Tablas

| Área | Tablas |
| --- | --- |
| Cuentas (Better Auth) | `users` (con `role`, `banned`, `phone`, `document_type`, `document_number`), `sessions` (con `impersonated_by`), `accounts`, `verifications`, `rate_limits` |
| Perfil | `addresses` (una por defecto por usuario), `wishlist_items` |
| Catálogo | `categories`, `products` (+ `search_vector`, `featured`), `product_variants` (+ `low_stock_threshold`), `product_images`, `product_reviews` |
| Inventario | `inventory_movements` (`quantity_delta`, `stock_after`, `reason`) |
| Carrito | `carts` (`user_id` opcional), `cart_items` |
| Envío y descuentos | `shipping_methods`, `shipping_rates` (por provincia), `coupons`, `coupon_redemptions` |
| Pedidos | `orders`, `order_items`, `order_status_history` |
| Pagos | `payments` (un intento por fila, `client_transaction_id` único ≤ 50), `refunds` |
| Soporte | `support_tickets`, `ticket_messages` (`is_internal` = nota que el cliente no ve) |
| Admin | `audit_logs` (solo inserción), `email_log` |

### Enums

- `user_role`: customer · support · admin
- `document_type`: cedula · ruc · pasaporte · consumidor_final
- `product_status`: draft · active · archived
- `order_status`: pending_payment · paid · preparing · shipped · delivered · cancelled · refunded
- `order_payment_status`: unpaid · paid · partially_refunded · refunded · failed
- `payment_provider`: payphone · kushki · datafast · bank_transfer · cash_on_delivery · whatsapp
- `payment_status`: pending · approved · rejected · cancelled · refunded
- `refund_status`: pending · completed · failed
- `inventory_reason`: initial · restock · order · cancel · return · manual_adjust
- `coupon_type`: percent · fixed
- `review_status`: pending · approved · rejected
- `ticket_status`: open · waiting_support · waiting_customer · resolved · closed
- `ticket_priority`: low · normal · high · urgent
- `ticket_category`: order · payment · shipping · product · return · account · other
- `email_status`: queued · sent · failed

## Better Auth

```ts
betterAuth({
  database: drizzleAdapter(db, { provider: "pg", usePlural: true, schema }),
  user: { additionalFields: { phone: { type: "string", required: false }, /* documentType, documentNumber… */ } },
  plugins: [admin({ defaultRole: "customer", adminRoles: ["admin"] })],
});
```

Un solo rol por usuario (la columna es un enum; no uses roles separados por comas).
Probado: registro, inicio de sesión y rol por defecto contra este esquema con better-auth 1.7.

## Búsqueda

`products.search_vector` es una columna generada (español, sin acentos; nombre y marca pesan más que la descripción).

```sql
-- texto completo
WHERE search_vector @@ websearch_to_tsquery('spanish', public.immutable_unaccent($1))
ORDER BY ts_rank(search_vector, websearch_to_tsquery('spanish', public.immutable_unaccent($1))) DESC
-- erratas / autocompletado (índice trigram)
WHERE public.immutable_unaccent(lower(name || ' ' || brand)) % public.immutable_unaccent(lower($1))
```

## Reglas para el backend

- Al crear el pedido, en la misma transacción: `UPDATE product_variants SET stock = stock - $n WHERE id = $id AND stock >= $n`
  (0 filas = sin stock) + fila en `inventory_movements` (reason `order`). Al cancelar, lo inverso (`cancel`).
- Cada cambio de estado de pedido → fila en `order_status_history`.
- Cada acción de admin/soporte → fila en `audit_logs` (`action` = `entidad.verbo`, con `before`/`after`).
- `orders.payment_status` lo actualiza el backend a partir de `payments`/`refunds`.

## Datos iniciales

- `pnpm db:seed` — catálogo del PDF (idempotente; registra el stock inicial en `inventory_movements`).
- `pnpm db:seed:reference` — métodos de envío de ejemplo (provisionales; se editan en el admin).
- `pnpm db:set-role email@ejemplo.com admin` — da rol a un usuario ya registrado (así se crea el primer admin).
- `pnpm db:check` — comprueba que las migraciones son coherentes (también en CI).
