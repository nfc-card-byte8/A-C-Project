# A/C Project · Tienda online

E-commerce completo en TypeScript: tienda, carrito, pago y panel de administración.

## Arquitectura

| Capa | Tecnología | Dónde |
| --- | --- | --- |
| Frontend | Next.js (App Router, Cache Components), React, Tailwind CSS | `src/app`, `src/components` |
| Backend | Servicios de servidor + Server Actions con validación Zod | `src/server`, `src/app/**/actions.ts` |
| Dominio | Reglas de negocio puras y testeadas (carrito, precios) | `src/domain` |
| Base de datos | PostgreSQL + Drizzle ORM con migraciones versionadas | `src/db`, `drizzle/` |

Principios:

- Tienda para Ecuador: dólares (USD), formato `es-EC`. El dinero se guarda en centavos (`integer`), nunca en decimales.
- Producto = ficha comercial; variante (SKU) = lo que se vende, con precio y stock propios.
- Las líneas de pedido copian nombre, SKU y precio para que un pedido no cambie si cambia el catálogo.
- El catálogo se cachea (`"use cache"` + etiqueta `catalog`); carrito y cuenta se sirven en cada petición.
- El logo definitivo está pendiente: la cabecera usa una marca de texto (`src/components/site-header.tsx`).

## Puesta en marcha

Requisitos: Node 22+, pnpm y PostgreSQL 16.

```bash
cp .env.example .env        # ajusta DATABASE_URL
pnpm install
pnpm db:migrate             # crea las tablas
pnpm db:seed                # importa el catálogo (data/catalog.json)
pnpm db:seed:reference      # métodos de envío de ejemplo
pnpm dev                    # http://localhost:3000
```

## Despliegue (Vercel + Neon)

1. Importar el repositorio en Vercel.
2. En el proyecto de Vercel, Storage → añadir Neon Postgres y conectarlo (crea `DATABASE_URL`).
3. Variables en Vercel (Production y Preview): `BETTER_AUTH_SECRET` (cuentas) y `CRON_SECRET` (tarea programada).
   Opcionales: `RESEND_API_KEY` + `EMAIL_FROM` (sin ellas no se envían emails y las cuentas nacen confirmadas),
   `PAYPHONE_TOKEN` + `PAYPHONE_STORE_ID` (pago con tarjeta). Lista completa en `docs/backend.md`.
4. Cada push despliega. El script `vercel-build` aplica migraciones, importa el catálogo y compila.

## Scripts

- `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`
- `pnpm db:generate` — genera una migración tras cambiar `src/db/schema.ts`
- `pnpm db:migrate` — aplica migraciones
- `pnpm db:seed` — importa o actualiza el catálogo desde `data/catalog.json` (extraído del PDF)
- `pnpm db:seed:reference` — métodos de envío de ejemplo
- `pnpm db:set-role <email> <customer|support|admin>` — cambia el rol de un usuario (primer admin)
- `pnpm db:check` — valida las migraciones

Esquema, enums, búsqueda y proveedor: [docs/base-de-datos.md](docs/base-de-datos.md).

## Estado

- [x] Esqueleto, esquema de base de datos y CI
- [x] Catálogo con categorías, ficha de producto con variantes y stock
- [x] Carrito persistente (cookie + base de datos)
- [x] Catálogo real del PDF: 64 fichas (65 artículos), 5 categorías, marca y atributos
- [ ] Precios de venta definitivos (ahora = precio de referencia del PDF) y stock real (ahora 1 ud.)
- [x] Backend de checkout y pagos (Payphone, transferencia, contra entrega), cuentas, admin y soporte: ver [docs/backend.md](docs/backend.md)
- [ ] Páginas de cuenta, checkout, panel de administración y panel de soporte (frontend)
- [ ] Contratar Payphone y Resend, y cargar sus claves en Vercel
- [ ] Despliegue
