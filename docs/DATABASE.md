# Base de datos

## `public.shops`

Una fila por propietario; la tienda es un documento JSONB atómico.

| Columna | Tipo | Descripción |
|---|---|---|
| `owner` | `uuid` PK → `auth.users(id)` | Propietario |
| `version` | `integer` | Versión para escrituras concurrentes |
| `data` | `jsonb` | Documento `Shop` |
| `updated_at` | `timestamptz` | Asignado por PostgreSQL |

La API lee y escribe con la service role; los usuarios autenticados solo pueden leer su fila por RLS. No hay políticas de escritura para `authenticated`.

## Documento `Shop`

```ts
{
  schemaVersion: 2,
  settings: {
    businessName, taxId, phone, email, address,
    currency: 'CLP', timezone: 'America/Santiago'
  },
  categories: Category[],
  suppliers: Supplier[],
  purchaseIdeas: PurchaseIdea[],
  purchases: Purchase[],
  channels: Channel[],
  posts: SocialPost[],
  stores: Store[],
  clients: Client[],
  variants: Variant[],
  orders: Order[],
  supplies: Supply[],
  movements: Movement[],
  priceChanges: PriceChange[],
  operations: string[]
}
```

| Colección | Campos principales |
|---|---|
| `categories[]` | `id`, `name`, `attributes[]`, `active`, `createdAt` |
| `suppliers[]` | `id`, `name`, `contactName`, `phone`, `email`, `address`, `taxId`, `website`, `paymentTerms`, `leadTimeDays`, `notes`, `active`, `lat`, `lng`, `accuracy`, `geoUpdatedAt` |
| `stores[]` | `id`, `name`, `address`, `commune`, `city`, `lat`, `lng`, `phone`, `email`, `hours`, `notes`, `isDefault`, `active` |
| `clients[]` | `id`, `name`, `phone`, `email`, `address`, `taxId`, `notes`, `createdAt` |
| `variants[]` | `id`, `name`, `categoryId`, `supplierId`, `attributes[]`, `size?`, `color?`, `sku`, `barcode`, `unit`, `price`, `purchasePrice`, `profitPercent`, `priceMode`, `stock`, `minStock`, `active` |
| `orders[]` | `id`, `number`, `clientId`, `lines[]`, `total`, `status`, `paymentMode`, `method`, `dueDate`, `paidAt`, `deliveries[]`, `refunds[]`, `dueHistory[]` |
| `supplies[]` | `id`, `orderId`, `variantId`, `supplierId`, `unitCost`, `quantity`, `received`, `eta`, `cancelled` |
| `purchases[]` | `id`, `supplierId`, `description`, `date` (`YYYY-MM-DD`), `total`, `paidAmount`, `notes`, `items[]` (`variantId`, `name`, `quantity`, `unitPrice` congelados al registrar la compra), `createdAt`, `updatedAt?` |
| `movements[]` | `id`, `variantId`, `delta`, `reason`, `at`, `orderId?` |
| `priceChanges[]` | `id`, `at`, `mode`, `rounding`, `items[]` (precio y margen anterior/nuevo) |
| `posts[]` | `id`, `text`, `image?` (data URL base64 JPEG/PNG/WebP), `date` (`YYYY-MM-DD`), `position`, `ai?` (`at`, `summary?`, `textSuggestion?`, `improvements?`, `hashtags?`, `imageFeedback?`, `recommendedDate?`, `orderAdvice?`, `warnings?`, `confidence`), `createdAt`, `updatedAt?` |

Los precios son enteros CLP. Las fechas de compromiso usan `YYYY-MM-DD`; los eventos usan ISO 8601.

### Publicaciones de RRSS (`posts[]`)

- Cada publicación guarda su imagen como data URL base64 dentro del propio documento `Shop` (límite de la imagen ~3 MB en base64 en el dominio; la app comprime a JPEG de 1024 px).
- El orden es por `date`, luego `position` manual dentro del mismo día y, como desempate, `createdAt` e `id`.
- Los comandos `post.save`, `post.move` y `post.remove` mantienen la numeración de `position`; crear o mover una publicación a otro día la ubica al final de ese día.
- `normalizeShop` agrega `posts: []` a documentos antiguos; no se requiere migración SQL ni cambio de `schemaVersion`.

## Reglas clave

- El stock disponible es `stock - reservas de pedidos pendientes`.
- Los pedidos reservan unidades al crearse y se asignan por antigüedad.
- Las entregas son parciales y descuentan solo lo entregado.
- Un pedido tiene un pago único; los reembolsos son parciales o totales.
- Solo las devoluciones marcadas `restock` vuelven al inventario.
- Los SKU y códigos de barras son únicos.
- Los atributos se validan por nombre único y se migran desde `size`/`color`.
- Proveedores y tiendas validan latitud/longitud en rango y en pares.
- Exactamente una tienda activa puede ser la predeterminada.
- No se archiva una categoría con productos asignados.
- Los comandos son idempotentes por `operation.id`.
- La versión debe incrementar exactamente uno en cada escritura.

## Migraciones

1. `20261023000100_initial_shop.sql`: tabla, trigger de versión, RLS y publicación.
2. `20261129000100_generic_catalog.sql`: backfill de las colecciones nuevas y constraint actualizado.

## Tests

`tests/supabase-db.test.mjs` levanta PGlite, aplica todas las migraciones y verifica RLS, versiones, inmutabilidad del propietario y rechazo de documentos inválidos.
