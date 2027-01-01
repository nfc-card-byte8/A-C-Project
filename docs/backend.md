# Backend

Todo el backend vive en `src/server/**` (servicios para Server Components y Server Actions) y `src/domain/**`
(reglas de negocio puras, con tests). Las páginas y Server Actions de `src/app/**` solo validan el formulario
y llaman a estas funciones. Las funciones devuelven `{ ok: true, data } | { ok: false, error, fieldErrors? }`
con mensajes en español listos para mostrar.

## Elecciones técnicas

| Pieza | Elección | Por qué |
| --- | --- | --- |
| Autenticación | [Better Auth](https://better-auth.com) + adaptador Drizzle + plugin `admin` | Sin coste por usuario, datos en nuestra base, roles y suspensión de cuentas incluidos. |
| Pago (activo) | Coordinado por WhatsApp | El cliente envía su pedido ya escrito al número de administración (`WHATSAPP_ORDERS_NUMBER`) con un enlace `wa.me`; no necesita cuenta ni API de WhatsApp. |
| Pagos con tarjeta (desactivado) | [Payphone](https://docs.payphone.app/boton-de-pago-por-redireccion), botón por redirección | Pasarela ecuatoriana más sencilla de contratar para pymes; acepta tarjetas y la app Payphone. Stripe no opera en Ecuador. |
| Otros pagos (desactivados) | Transferencia/depósito y contra entrega | Muy usados en Ecuador; se confirman a mano desde el panel. |
| Emails | [Resend](https://resend.com) | API simple, plan gratuito de 3.000 emails/mes. Sin clave, los emails salen por consola. |
| Fotos de producto | Vercel Blob | Se conecta desde Vercel → Storage; sin servidor propio. |
| Tareas programadas | Vercel Cron (`vercel.json`) + `after()` | Cancela pedidos impagos: con Vercel Schedules y, como respaldo, tras cada compra y al abrir el listado de pedidos. |

## Roles y permisos (`src/domain/permissions.ts`)

- **customer**: compra, ve sus pedidos, abre consultas de soporte.
- **support**: tickets, consulta pedidos y clientes, cambia estado de pedidos (p. ej. «Enviado»), confirma pagos manuales. No ve costes ni toca productos.
- **admin**: todo, incluidos productos, reembolsos, roles, suspensiones y métricas.

Primer administrador: regístrate en la tienda y ejecuta `pnpm db:set-role tu@correo.com admin`.

Las funciones de gestión llaman a `requirePermission(...)`: sin sesión redirigen a `/entrar`; sin permiso responden 404.

## Módulos

| Archivo | Funciones |
| --- | --- |
| `server/auth/index.ts` | `getCurrentUser`, `requireUser`, `requireRole`, `requirePermission`, `can`, `signUp`, `signIn`, `signOut`, `requestPasswordReset`, `resetPassword`, `resendVerificationEmail`, `changePassword` |
| `server/account.ts` | `getProfile`, `updateProfile`, `listAddresses`, `saveAddress`, `setDefaultAddress`, `deleteAddress` |
| `server/orders.ts` | `listShippingMethods`, `getCheckoutOptions`, `quoteCheckout`, `placeOrder`, `listMyOrders`, `getMyOrder`, `cancelMyOrder`, `retryPayment` |
| `server/support.ts` | Cliente: `createTicket`, `listMyTickets`, `getMyTicket`, `replyToMyTicket`, `closeMyTicket`. Equipo: `listTickets`, `getTicket`, `replyToTicket` (con nota interna), `setTicketStatus`, `setTicketPriority`, `assignTicket`, `getSupportSummary` |
| `server/admin/products.ts` | `listProducts`, `getProductForEdit`, `createProduct`, `updateProduct`, `setProductStatus`, `archiveProduct`, `deleteProduct`, `adjustStock`, `listInventoryMovements`, `uploadProductImage`, `listCategoriesForAdmin`, `saveCategory` |
| `server/admin/orders.ts` | `listOrders`, `getOrder`, `updateOrderStatus`, `confirmManualPayment`, `setInternalNote`, `registerRefund` |
| `server/admin/customers.ts` | `listCustomers`, `getCustomer`, `setUserRole`, `banUser`, `unbanUser`, `listStaff` |
| `server/admin/metrics.ts` | `getDashboardStats({ from, to })`: ventas, pedidos, ticket medio, clientes nuevos (con % frente al periodo anterior), serie diaria, top productos, poco stock, formas de pago, ventas por provincia y pendientes (transferencias por confirmar, pedidos por enviar, tickets esperando) |

Rutas HTTP: `/api/auth/*` (Better Auth), `/api/pagos/payphone/retorno` (vuelta del pago), `/api/cron/pedidos` (tarea programada).

## Flujo de compra

1. `placeOrder` en una transacción: relee precios, envío por provincia y cupón; descuenta stock con
   `UPDATE … WHERE stock >= n` (dos compras simultáneas no venden la misma unidad); guarda líneas, inventario,
   historial, cupón e intento de pago; vacía el carrito.
2. IVA: los precios son PVP con IVA incluido; el 15 % se **desglosa** del total (no se suma).
3. Pago por WhatsApp (único activo): el pedido queda «Pendiente de pago». El cliente ve la nota de pedido y el botón
   que abre el chat con administración con el pedido escrito (`src/domain/whatsapp-order.ts`). El equipo acuerda el pago
   en el chat (el mensaje lleva un enlace al PDF, `/pedido/[id]/nota.pdf`, abierto sin sesión y protegido por el id aleatorio) y lo confirma en el panel. Las formas que se ofrecen están en `ACTIVE_PAYMENT_METHODS` (`src/domain/payment.ts`);
   los puntos 4 a 6 solo aplican si se reactivan.
4. Payphone: se prepara el cobro y se lleva al cliente al formulario. Al volver, `/api/pagos/payphone/retorno`
   confirma (obligatorio en < 5 min), comprueba importe e id, y marca el pedido como pagado. Idempotente.
5. Transferencia: el pedido queda «Pendiente de pago» con los datos bancarios; el equipo lo confirma en el panel.
6. Contra entrega (hasta $200): pasa directo a «En preparación»; se marca cobrado al entregar.
7. Impagos: WhatsApp caduca a los 7 días, Payphone caduca a la hora y transferencia a las 48 h; se cancelan y el stock vuelve (Vercel Schedules, y además tras cada compra y al abrir pedidos en el panel).
8. Cada cambio de estado pasa por `changeOrderStatus` (valida la transición, historial, auditoría, email al cliente).

## Variables de entorno

Ver `.env.example`. En las versiones de prueba de Vercel, sin un `BETTER_AUTH_SECRET` válido se deriva uno de `DATABASE_URL`
(`src/lib/auth-secret.ts`). En producción hacen falta: `BETTER_AUTH_SECRET` (32 caracteres o más), `APP_URL`, `RESEND_API_KEY` + `EMAIL_FROM`
(dominio verificado en Resend), `CRON_SECRET`, y para tarjetas `PAYPHONE_TOKEN` + `PAYPHONE_STORE_ID`
(Payphone Developer → tu aplicación; registra como dominio el de la tienda). `BLOB_READ_WRITE_TOKEN` lo crea Vercel al conectar Blob.

## Pruebas

- `pnpm test`: reglas de negocio y clientes externos simulados.
- `pnpm test:integration`: recorre registro, compras, cancelación, Payphone simulado, panel de admin y soporte
  contra PostgreSQL real (necesita `pnpm db:migrate && pnpm db:seed && pnpm db:seed:reference`). También corre en CI.
