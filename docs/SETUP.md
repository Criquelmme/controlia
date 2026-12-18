# Poner en marcha Controlia

Runbook único para levantar la API y la app contra el proyecto Supabase real.
Para el modelo de datos y permisos ver [`DATABASE.md`](DATABASE.md); para el
detalle de Supabase, [`SUPABASE.md`](SUPABASE.md). La app guarda la tienda en el
teléfono: ver [`LOCAL_FIRST.md`](LOCAL_FIRST.md).

## Proyecto Supabase

| Dato | Valor |
|---|---|
| `project_ref` | `fdfgglmknbmcbjuxuwoq` |
| URL | `https://fdfgglmknbmcbjuxuwoq.supabase.co` |
| Región / plan | Según el dashboard |
| Migraciones aplicadas | 7 (ver abajo) |

El 29/11/2026 se verificó y completó el esquema remoto:

- `public.shops` existe con `owner` (PK, FK a `auth.users` con `on delete cascade`),
  `version`, `data` y `updated_at`.
- `shop_data_shape` incluye `schemaVersion`, `settings`, `categories`,
  `suppliers`, `stores`, `priceChanges` además de `clients`, `variants`,
  `orders`, `supplies`, `movements` y `operations`.
- RLS **habilitado y forzado**. Única política: `shop_owner_read` (`select`
  para `authenticated` con `auth.uid() = owner`).
- Permisos: `authenticated` solo `select`; `service_role` todo; `anon` nada.
- Trigger `shops_before_update` → `enforce_shop_version()`: el dueño es
  inmutable, la versión sube exactamente en uno y `updated_at` se actualiza.
- La función es `security invoker`, con `search_path = ''`, y sin `execute`
  para `public`, `anon` ni `authenticated`.
- Advisors: sin hallazgos de rendimiento; una advertencia de seguridad
  (protección de contraseñas filtradas desactivada, ver pendientes).

## Historial de migraciones

El proyecto se creó aplicando la primera migración a mano desde el SQL Editor,
sin historial. Para que coincida con el repositorio se registró el baseline:

| Versión | Nombre | Cómo quedó registrada |
|---|---|---|
| `20261023000100` | `initial_shop` | Baseline (el esquema ya existía) |
| `20261129000100` | `generic_catalog` | Aplicada vía MCP el 29/11/2026 |
| `20261130000100` | `entitlements` | Aplicada vía MCP el 29/11/2026 |
| `20261130000200` | `phone_verifications` | Aplicada vía MCP el 02/12/2026 |
| `20261130000300` | `verification_attempts` | Aplicada vía MCP el 02/12/2026 |
| `20261130000400` | `verification_channels` | Aplicada vía MCP el 02/12/2026 |
| `20261202000100` | `photos` | Aplicada vía MCP el 02/12/2026 |

Con esto, un futuro `supabase db push` no reintenta ninguna de las siete.

## Requisitos

- Node.js >= 22.13 y npm 11+.
- `npm install` (workspaces) y `npm run build -w @controlia/domain`.
- Expo Go en el teléfono (o emulador Android/iOS).
- Opcional: Supabase CLI y Docker solo para desarrollo local o despliegue.

## Variables de entorno

`apps/api/.env` (no se versiona):

```env
SUPABASE_URL=https://fdfgglmknbmcbjuxuwoq.supabase.co
SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
SUPABASE_SECRET_KEY=...      # service/secret key (solo en la API)
PORT=3001
SWAGGER_ENABLED=true
LICENSE_CODES=CONTROLIA-TEST-2026
# Verificación de cuenta (código por correo o WhatsApp): ver VERIFICATION.md
VERIFICATION_SECRET=...
KAPSO_API_KEY=...
KAPSO_PHONE_NUMBER_ID=...
RESEND_API_KEY=...
RESEND_FROM=Controlia <onboarding@resend.dev>
```

`apps/mobile/.env` (no se versiona):

```env
EXPO_PUBLIC_SUPABASE_URL=https://fdfgglmknbmcbjuxuwoq.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=sb_publishable_...
EXPO_PUBLIC_API_URL=http://<IP-LAN-del-PC>:3001/v1
```

- La **publishable key** es pública y sirve para la app y para verificar el
  Bearer en la API.
- La **secret key** solo va en la API. Se obtiene en el dashboard
  (Project Settings → API keys) y nunca debe llegar a la app ni al repo.
- En teléfono físico, `EXPO_PUBLIC_API_URL` debe usar la IP LAN del PC
  (`ipconfig`), no `127.0.0.1`. La API ya escucha en `0.0.0.0:3001`.

## Levantar

Terminal 1:

```powershell
npm run dev:api
```

Terminal 2:

```powershell
npm run dev:mobile
```

Luego escanea el QR con Expo Go. En Windows, acepta el permiso de firewall
para Node en la red privada la primera vez.

### Desde fuera de la red (túnel)

Requisito: `cloudflared` instalado y en el `PATH`.

```powershell
npm run dev:tunnel
```

El script `scripts/dev-expo-tunnel.mjs`:

1. Levanta la API en `http://127.0.0.1:3001` (la reutiliza si ya está corriendo).
2. Abre un túnel de Cloudflare hacia la API y escribe su URL pública
   (`https://<aleatorio>.trycloudflare.com/v1`) en `apps/mobile/.env.local`,
   que tiene prioridad sobre `.env` y no se versiona.
3. Arranca Expo con `--tunnel ngrok` (no requiere cuenta Expo); el QR del
   túnel permite abrir la app con Expo Go desde cualquier red.
4. Mantiene actualizadas las rutas efímeras: un watcher revisa el túnel de la
   API y el de ngrok cada pocos segundos, reescribe `apps/mobile/.env.local`
   si cambia la API y guarda el estado actual en `dev-urls.json` (ignorado por
   git), que siempre contiene `api`, `swagger`, `expoGo`, `web` y `updatedAt`.

Al salir con `Ctrl+C` se detienen la API, el túnel y Expo, y `dev-urls.json`
queda con `"active": false`. Las URL de `trycloudflare.com` y del túnel de
Expo son efímeras: cambian en cada ejecución.

## Verificación

1. `GET http://localhost:3001/v1/health` → `{"status":"ok",...}`.
2. Swagger: `http://localhost:3001/v1/docs`.
3. Login en la app con el usuario propietario (correo/contraseña).
4. Crear una categoría y un producto; recargar la app para confirmar que la
   escritura llegó a Supabase (`select count(*) from public.shops` debe ser 1
   para el dueño).
5. Sin Bearer, `GET /v1/shop` debe responder `401`.

## Pendientes manuales (dashboard)

Estos pasos no se pueden hacer por MCP/SQL y quedan a cargo del propietario:

1. Copiar la **secret key** a `apps/api/.env` y reiniciar la API.
2. Authentication → **mantener habilitado el registro público** para que los
   usuarios puedan crear su cuenta desde la app (onboarding). El proyecto remoto
   ya tiene `disable_signup = false`. En **Authentication → Emails**, desactiva
   **"Confirm email"** (equivale a `enable_confirmations = false`): la
   verificación la maneja la propia app con un código enviado por correo
   (Resend) o WhatsApp (Kapso), elegido por el usuario tras el alta. Ver
   [`VERIFICATION.md`](VERIFICATION.md).
3. Authentication → activar **Leaked password protection** (advertencia del
   advisor de seguridad).
4. Revisar los usuarios existentes en Authentication:
   - El usuario de prueba `tu-correo@ejemplo.com` puede eliminarse.
   - Un colaborador debe tener `app_metadata.shop_owner` con el UUID del
     propietario; si no, la API lo trata como dueño de su propia tienda vacía.
     Los usuarios creados por `POST /v1/users` ya quedan enlazados así.

## Aplicar cambios de esquema en el futuro

Opción A, con MCP de Supabase (lo usado aquí): crear el archivo en
`supabase/migrations/`, aplicar su SQL con `apply_migration` y registrar la
versión con el prefijo del archivo.

Opción B, con CLI:

```powershell
supabase link --project-ref fdfgglmknbmcbjuxuwoq
supabase db push
```

Antes de dar por cerrado un cambio, correr los advisors de seguridad y
rendimiento y revisar [`DATABASE.md`](DATABASE.md).

## MCP de Supabase en OpenCode

Configurado en `~/.config/opencode/opencode.json`:

```json
{
  "mcp": {
    "servers": {
      "supabase": {
        "type": "remote",
        "url": "https://mcp.supabase.com/mcp?project_ref=fdfgglmknbmcbjuxuwoq&features=docs%2Caccount%2Cdatabase%2Cdebugging%2Cdevelopment%2Cfunctions%2Cbranching%2Cfeedback%2Cnotebooks"
      }
    }
  }
}
```

La autenticación es OAuth: se inicia desde `/mcps` dentro de OpenCode y se
completa en el navegador. El callback usa un puerto local efímero; no se debe
abrir a mano. Las skills `supabase` y `supabase-postgres-best-practices` están
instaladas de forma global en `~/.agents/skills`.

## Problemas comunes

| Síntoma | Causa / solución |
|---|---|
| `401` en `/v1/shop` | Falta `Authorization: Bearer` o la sesión expiró. |
| `Configuración inválida` al arrancar la API | Falta una variable en `apps/api/.env`. |
| La app dice que falta configuración | No existe `apps/mobile/.env` o está vacío. |
| `No se pudo cargar la tienda` | `SUPABASE_SECRET_KEY` inválida o sin permisos. |
| El teléfono no conecta a la API | Usa la IP LAN, misma red Wi-Fi y revisa el firewall. |
| App sin datos tras login | El usuario no es dueño de una tienda; revisa `app_metadata.shop_owner`. |
