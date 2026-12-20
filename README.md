# Controlia

Gestor de tienda **mobile-first**: app Expo/React Native + API NestJS + Supabase.

La web anterior quedó archivada en el tag **`web-final`**. El cliente actual es la app móvil; la API es independiente y desplegable con Docker.

## Stack

| Capa | Tecnología |
|---|---|
| App | Expo SDK 58, React Native 0.88, Expo Router, TypeScript |
| Estado | TanStack Query + caché persistente para lectura offline |
| API | NestJS 12 + Fastify, Swagger, class-validator |
| Dominio | `@controlia/domain` (reglas compartidas, TypeScript) |
| Datos | SQLite local (documento de tienda) + Supabase para proveedores y sincronización |
| Auth | Supabase Auth con Bearer JWT |
| Asistente | Proxy a proveedores compatibles con OpenAI, solo lectura |

## Estructura

```
controlia/
├── apps/
│   ├── api/          # NestJS + Fastify + Swagger
│   └── mobile/       # Expo Router
├── packages/
│   └── domain/       # Tipos, comandos y motor de precios
├── supabase/         # Migraciones SQL
├── docs/
├── docker-compose.yml
└── package.json      # npm workspaces
```

## Requisitos

- Node.js >= 22.13.
- npm 11+.
- Proyecto Supabase con las dos migraciones aplicadas.
- Expo Go para desarrollo o EAS para APK/TestFlight.

## Instalación

Guía completa de puesta en marcha: [`docs/SETUP.md`](docs/SETUP.md).

```bash
npm install
npm run build -w @controlia/domain
```

## API

```bash
cp apps/api/.env.example apps/api/.env
# SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, SUPABASE_SECRET_KEY
npm run dev:api
```

- API: `http://localhost:3001/v1`
- Swagger: `http://localhost:3001/v1/docs`
- OpenAPI JSON: `http://localhost:3001/v1/docs-json`
- Health: `http://localhost:3001/v1/health`

### Endpoints

| Método | Ruta | Descripción |
|---|---|---|
| `GET` | `/v1/health` | Estado del servicio |
| `GET` | `/v1/shop` | Tienda completa + versión |
| `POST` | `/v1/shop/commands` | Comandos de negocio idempotentes |
| `POST` | `/v1/users` | Crear acceso colaborador (solo propietario) |
| `POST` | `/v1/assistant/chat` | Asistente de solo lectura (requiere `X-LLM-Key`) |
| `POST` | `/v1/assistant/scan` | Detectar producto o proveedor desde una foto (requiere `X-LLM-Key`) |
| `POST` | `/v1/assistant/post-review` | Recomendaciones para una publicación de RRSS (requiere `X-LLM-Key`; no guarda nada) |
| `POST` | `/v1/assistant/test` | Probar la API key del proveedor |
| `GET` | `/v1/entitlement` | Estado de la licencia (activa/plan) |
| `POST` | `/v1/entitlement/redeem` | Canjear código de licencia |
| `POST` | `/v1/photos` | Sincronizar foto (base64). Requiere licencia activa |
| `GET` | `/v1/photos` | Listar fotos sincronizadas. Requiere licencia activa |
| `POST` | `/v1/verification/start` | Enviar código de verificación por `email` o `whatsapp` |
| `POST` | `/v1/verification/check` | Validar el código de verificación |
| `GET` | `/v1/verification/status` | Estado de verificación del teléfono (WhatsApp) |
| `GET` | `/v1/verification/phone` | Teléfono registrado del usuario |

La autenticación de la app es **Bearer** con el access token de Supabase. La API no usa cookies ni `Origin`.

### Comandos principales

`client.save`, `variant.create`, `variant.save`, `variant.prices`, `stock.adjust`, `category.save`, `category.archive`, `supplier.save`, `supplier.archive`, `store.save`, `store.archive`, `store.setDefault`, `order.create`, `order.deliver`, `order.cancel`, `payment.record`, `payment.reschedule`, `refund.create`, `supply.create`, `supply.receive`, `supply.cancel`, `purchase.save`, `purchase.remove`, `cash.move`, `cash.void`, `post.save`, `post.move`, `post.remove`.

Todos son idempotentes por `id` y se aplican sobre el documento atómico de la tienda con control de versión.

## App móvil

```bash
cp apps/mobile/.env.example apps/mobile/.env
# EXPO_PUBLIC_SUPABASE_URL, EXPO_PUBLIC_SUPABASE_ANON_KEY
# EXPO_PUBLIC_API_URL (en dispositivo físico usa la IP LAN)
npm run dev:mobile
# O todo junto (API + túnel + Expo --tunnel) para acceder desde fuera de la red:
npm run dev:tunnel
```

Incluye:

- Registro y onboarding deslizable: cuenta, contacto, tienda, cómo nos conoció y funciones premium bloqueadas (agentes de venta, IA y detección con foto).
- Login con Supabase y sesión en SecureStore (con chunking).
- Resumen, pedidos, productos, precios, proveedores, tiendas, categorías y clientes.
- Productos genéricos con atributos, SKU, código de barras, unidad y stock mínimo.
- Precios masivos por margen sobre costo o sobre venta, con redondeos e historial.
- Proveedores y tiendas con geolocalización: GPS, coordenadas manuales, enlace a Maps y distancia.
- Pedidos con entrega parcial, pago, cancelación e historial.
- Compras realizadas: proveedor, detalle, fecha, monto total, pagado y saldo pendiente. Permite agregar productos del inventario; el nombre y el precio unitario quedan congelados en la compra aunque después varíe el costo en inventario.
- Caja del negocio: aportes, entradas, compras/gastos y retiros, con saldo propio independiente de las ventas.
- Caché de lectura del último snapshot sincronizado.
- Asistente con IA usando la API key del proveedor; guardada en SecureStore y nunca persistida en la API.
- Publicaciones de RRSS: imagen (base64 en la publicación), texto y fecha, ordenadas por fecha con reordenamiento manual dentro del mismo día y recomendaciones de IA al subir la imagen (texto para RRSS y mejoras según la imagen).
- Fotos de productos/proveedores: se guardan SIEMPRE localmente (archivo + base64) y se sincronizan al servidor SOLO con licencia activa.

## Asistente

- Proveedores permitidos: OpenAI, OpenRouter, Groq, DeepSeek, Mistral y Together (compatibles con la API de OpenAI).
- La clave viaja en `X-LLM-Key` por HTTPS y se usa en memoria; no se guarda ni se registra.
- Herramientas de solo lectura: resumen, productos, stock bajo, pedidos, clientes, proveedores, tiendas, ventas y cobros pendientes.
- Teléfonos y correos de clientes se envían enmascarados.
- Sin escrituras: no crea pedidos, no mueve stock, no registra pagos.

Ver [`docs/ASSISTANT.md`](docs/ASSISTANT.md).

## Supabase

1. Aplica `supabase/migrations/20261023000100_initial_shop.sql`.
2. Aplica `supabase/migrations/20261129000100_generic_catalog.sql`.
3. Aplica `supabase/migrations/20261130000100_entitlements.sql` (licencias).
4. Aplica `supabase/migrations/20261130000200_phone_verifications.sql` (códigos de verificación).
5. Aplica `supabase/migrations/20261130000300_verification_attempts.sql` (límite de intentos).
6. Aplica `supabase/migrations/20261130000400_verification_channels.sql` (canal email/whatsapp).
7. Aplica `supabase/migrations/20261202000100_photos.sql` (fotos sincronizadas).
8. Habilita el registro de usuarios en Authentication y desactiva "Confirm email" (la verificación la hace la app por correo o WhatsApp; ver [`docs/VERIFICATION.md`](docs/VERIFICATION.md)).
9. La API usa la secret key solo en el servidor; la app usa la publishable key.

Estado del proyecto remoto, variables y pasos para levantar todo en
[`docs/SETUP.md`](docs/SETUP.md). Más detalles en
[`docs/SUPABASE.md`](docs/SUPABASE.md) y [`docs/DATABASE.md`](docs/DATABASE.md).

## Docker

```bash
docker compose up --build
```

La imagen compila `packages/domain` + `apps/api`, corre como usuario no root y expone `:3001`.
En este entorno Docker no está instalado, así que la imagen aún no se probó localmente.

Despliegue a producción (API en **VPS con Caddy HTTPS** o Fly.io + app con **EAS Build**): [`docs/DEPLOY.md`](docs/DEPLOY.md).
Configuración de Fly (alternativa) en [`fly.toml`](fly.toml).

## Calidad

```bash
npm test          # dominio + Postgres/RLS + API (e2e)
npm run typecheck # dominio + API + app
npm run build     # dominio + API
```

El bundle móvil se valida con:

```bash
cd apps/mobile
npx expo export --platform android
```

## Estado

- **M1** Dominio compartido extraído.
- **M2** Monorepo; web archivada; API y app base.
- **M3** API NestJS con Bearer, comandos, Swagger y health.
- **M4** Dockerfile y compose listos (sin probar por falta de Docker).
- **M5-M7** App base, productos/precios, proveedores/tiendas con GPS, categorías y clientes.
- **M8** Pedidos con entrega parcial, pago, cancelación, devoluciones, reprogramación, encargos y creación de usuarios.
- **Asistente** Backend y pantalla móvil implementados; pendiente de prueba con claves reales.
- Pendiente de pulido: builds EAS con iconos finales, prueba end-to-end contra Supabase real y despliegue del VPS.

## Seguridad

- La `SUPABASE_SECRET_KEY` nunca sale de la API.
- El token de Supabase se guarda en SecureStore, no en AsyncStorage plano.
- Las escrituras pasan por comandos validados en `@controlia/domain`.
- La API rechaza solicitudes sin Bearer válido.
- El asistente solo consulta y no permite SQL ni escrituras.
