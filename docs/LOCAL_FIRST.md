# Datos locales (local-first)

La app guarda la tienda en el teléfono. La nube deja de ser necesaria para
operar; por ahora solo los proveedores se guardan en Supabase.

## Modelo

- SQLite (`expo-sqlite`), base `controlia.db`, tabla `shop`:
  `owner`, `version`, `data` (documento JSON), `seeded`, `updated_at`.
- Se reutiliza todo el dominio (`@controlia/domain`): cada comando se aplica en
  el dispositivo con `applyCommand` y sube la versión local.
- La app ya no depende de la API para leer ni escribir productos, pedidos,
  clientes, categorías, tiendas, stock, precios o encargos.

## Fotos locales

- Al sacar una foto de un **producto** o un **proveedor**, la imagen procesada
  (JPEG ~1024 px) se guarda **siempre** localmente, sin depender de licencia ni
  de que el escaneo IA funcione.
- Copia persistente del archivo en `documentDirectory/photos/<id>.jpg`
  (directorio de documentos, no el temporal de la cámara).
- Registro en la tabla SQLite `photos` (id, owner, kind `product`|`supplier`,
  entity_id, local_uri, **base64**, mime, created_at): además del archivo, el
  contenido se guarda en **base64**.
- El escaneo con IA sigue requiriendo licencia activa + API key; si falla, la
  foto ya quedó guardada. En el servidor no se persiste nada del escaneo con IA.
- **Sincronización al servidor SOLO con licencia activa**: la app sube las fotos
  no sincronizadas (con base64) a `POST /v1/photos`; la API rechaza con 403 si
  no hay licencia. Se guardan en la tabla `public.photos` de Supabase
  (owner, kind, entity_id, local_id, base64, mime, local_uri, created_at,
  synced_at; RLS, escritura solo por la API). Se sincroniza al abrir/volver a
  primer plano con licencia y tras sacar una foto con licencia; la fila local se
  marca `synced = 1`. Sin licencia, las fotos viven solo en el dispositivo.

## Proveedores (nube)

- `supplier.save` y `supplier.archive` se envían a la API y se aplican sobre el
  documento de Supabase; la app actualiza su espejo local con la respuesta.
- Sin conexión no se pueden crear ni editar proveedores.
- El espejo local (`shop.suppliers`) existe para validar productos, pedidos y
  encargos sin red. No es la fuente de verdad.

## Primera ejecución

1. Si no hay fila local, la app intenta `GET /v1/shop`.
2. Si responde, guarda ese documento como semilla (`seeded = 1`).
3. Si no hay conexión, arranca vacía (`seeded = 0`) y reintenta en la próxima
   lectura, siempre que no haya cambios locales.

## Riesgos asumidos

- Sin sincronización paga, los datos viven en un solo teléfono: si se pierde o
  se desinstala, se pierden.
- No hay multi-dispositivo ni colaboradores hasta habilitar la sincronización.
- SQLite no va cifrado en Expo Go.
- El documento remoto de Supabase queda congelado (salvo proveedores) hasta
  que exista sincronización.

## Sincronización (licencia)

- Cada comando local se registra en la tabla `commands` (id, owner, kind,
  payload). Los proveedores no se registran porque tienen su flujo en la nube.
- `POST /v1/shop/sync` recibe los comandos pendientes, los aplica en el servidor
  (idempotente por `id`) y devuelve el documento autoritativo, con `applied` y
  `failed`.
- La app reemplaza su documento con el del servidor y reaplica los comandos
  creados mientras se sincronizaba; luego borra los ya enviados.
- Se ejecuta al abrir la app y al volver a primer plano si la licencia está
  activa, y hay un botón “Sincronizar ahora” en Más.

## Licencia

- Tabla `public.entitlements` (owner, plan, source, active, expires_at), solo
  accesible por la API.
- `LICENSE_CODES` en `apps/api/.env`: lista separada por comas. Para pruebas:
  `CONTROLIA-TEST-2026`.
- `POST /v1/entitlement/redeem` activa la licencia; `GET /v1/entitlement`
  devuelve el estado.
- La sincronización automática y la IA (asistente y escaneo de fotos) quedan
  bloqueadas sin licencia activa. El guardado local de fotos NO depende de la
  licencia; la sincronización de fotos al servidor SÍ requiere licencia activa.

## Pendiente

### Pago real

- Google Play Billing requiere un build propio (`expo-dev-client`/EAS), un
  producto en Play Console, cuenta de servicio con acceso a Play Developer API y
  un endpoint que verifique el recibo antes de activar el entitlement.

### IA

La IA con API key propia está implementada y **bloqueada por licencia**: el
asistente y el escaneo de fotos muestran un aviso y enlazan a activar el código.
