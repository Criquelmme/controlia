# Despliegue a producción

Guía para publicar Controlia: **API** en el VPS (HTTPS con Caddy), **app** con EAS Build y los servicios externos.

## Arquitectura

| Componente | Dónde |
|---|---|
| Supabase (Postgres + Auth + Storage) | Cloud (proyecto `fdfgglmknbmcbjuxuwoq`) |
| API NestJS | VPS `50.6.171.167` (`:3001`) detrás de Caddy HTTPS |
| App Expo | Play Store / APK interno (EAS Build) |
| Correo | Resend |
| WhatsApp | Kapso (opcional) |
| Captcha | Cloudflare Turnstile |

Es un **monorepo**: API y app comparten `packages/domain`. El build de la API usa la
raíz del repo como contexto (ver `apps/api/Dockerfile` y `docker-compose.yml`).

---

## Prerrequisitos

- Acceso SSH al VPS `50.6.171.167` (para Caddy y certificado HTTPS).
- Cuenta Expo + `eas-cli` (`npm i -g eas-cli`, `eas login`).
- Dominio propio (recomendado) para correo y, opcionalmente, para la API.

---

## 1. Supabase (checklist)

1. Migraciones de `supabase/migrations/` aplicadas al proyecto de producción.
2. Auth → **Confirm email desactivado** (la verificación la hace la app).
3. Auth → **Minimum password length** ≤ 8 (la app exige 8 + símbolo).
4. Auth → **URL Configuration → Redirect URLs**: agregar
   `controlia://reset-password` para que funcione "¿Olvidaste tu contraseña?".
5. Guardar `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` y `SUPABASE_SECRET_KEY`.
6. La secret key **solo** va en la API (Fly secrets); nunca en la app.

---

## 2. API en el VPS (actual)

**Caddy ya está instalado y activo** en el VPS, con certificado Let's Encrypt
para `50-6-171-167.sslip.io` y proxy a `127.0.0.1:3001`. Verificar:

```bash
curl https://50-6-171-167.sslip.io/v1/health
```

Pasos de referencia (si se reinstala o se usa otro dominio):

### 2.1 Instalar Caddy en el VPS

```bash
sudo apt install -y debian-keyring debian-archive-keyring apt-transport-https curl
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' \
  | sudo gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' \
  | sudo tee /etc/apt/sources.list.d/caddy-stable.list
sudo apt update && sudo apt install -y caddy
```

### 2.2 Configurar el proxy HTTPS

Edita `/etc/caddy/Caddyfile`:

```caddyfile
50-6-171-167.sslip.io {
  reverse_proxy 127.0.0.1:3001
}
```

```bash
sudo systemctl reload caddy
```

Caddy obtiene el certificado automáticamente. Abre los puertos **80 y 443**
en el firewall del VPS (y en el security group del proveedor si existe, p. ej.
`sudo ufw allow 80,443/tcp`).

### 2.3 Verificar

```bash
curl https://50-6-171-167.sslip.io/v1/health
```

Debe responder `{"status":"ok",...}`. Opcional: si usas tu propio dominio,
apunta su DNS a `50.6.171.167`, cambia el dominio en el `Caddyfile` y en
`EXPO_PUBLIC_API_URL` de `apps/mobile/eas.json`.

El `docker-compose.yml` publica el puerto 3001 en todas las interfaces; cuando
HTTPS ya funcione puedes cambiarlo a `"127.0.0.1:3001:3001"` y recargar el
firewall para que la API solo sea accesible a través de Caddy.

---

## 2B. Alternativa: API en Fly.io

> Solo si no usas el VPS. En ese caso cambia `EXPO_PUBLIC_API_URL` en
> `apps/mobile/eas.json` a `https://controlia-api.fly.dev/v1`.

### 2.1 Crear la app (una sola vez)

```bash
# desde la raíz del repo
fly launch --no-deploy --name controlia-api --region scl
```

- Si el nombre `controlia-api` está tomado, cambia `app =` en `fly.toml`.
- Cuando pregunte por Postgres/Redis: **no** crear nada (la base es Supabase).

### 2.2 Secrets

Cárgalos una vez; no van al repo ni a la imagen (`.dockerignore` excluye `.env`):

```bash
fly secrets set \
  SUPABASE_URL="https://fdfgglmknbmcbjuxuwoq.supabase.co" \
  SUPABASE_PUBLISHABLE_KEY="sb_publishable_..." \
  SUPABASE_SECRET_KEY="sb_secret_..." \
  VERIFICATION_SECRET="..." \
  LICENSE_CODES="..." \
  RESEND_API_KEY="..." \
  RESEND_FROM="Controlia <no-responder@mail.tudominio.com>" \
  TURNSTILE_SECRET_KEY="..."
```

Opcionales (WhatsApp):
```bash
fly secrets set KAPSO_API_KEY="..." KAPSO_PHONE_NUMBER_ID="..."
```

Para ver/actualizar: `fly secrets list`, `fly secrets unset NOMBRE`.

### 2.3 Desplegar

```bash
fly deploy          # build desde la raíz del repo
fly status
curl https://controlia-api.fly.dev/v1/health
```

Según `fly.toml`:
- Región `scl` (Santiago), 1 máquina shared 512 MB, siempre encendida.
- Health check cada 30 s contra `/v1/health`.
- HTTPS forzado.

### 2.4 Operación

```bash
fly logs            # logs en vivo
fly ssh console     # shell en la máquina
fly scale count 1   # nº de máquinas
fly releases        # historial de despliegues
fly releases rollback <version>   # volver atrás
```

### 2.5 Dominio propio (opcional)

```bash
fly certs add api.tudominio.com
# DNS: CNAME api -> controlia-api.fly.dev
```

Luego usa `https://api.tudominio.com/v1` como `EXPO_PUBLIC_API_URL`.

---

## 3. App con EAS Build (APK)

> No compiles el APK en Windows: falla por `MAX_PATH` en CMake/ninja. EAS Build lo hace en la nube.

El APK no usa `apps/mobile/.env` ni el túnel temporal de `npm run dev:tunnel`:
las variables `EXPO_PUBLIC_*` se hornean en el bundle al compilar.

El VPS ya tiene Caddy con HTTPS en `https://50-6-171-167.sslip.io/v1`
(`curl https://50-6-171-167.sslip.io/v1/health` responde `ok`), así que los
perfiles `preview` y `production` usan esa URL con
`usesCleartextTraffic=false`.

`apps/mobile/app.config.js` usa `expo-build-properties` y solo permitiría HTTP
sin cifrar si se define `EXPO_PUBLIC_ALLOW_CLEARTEXT=true`; hoy no se usa.

> `https://50.6.171.167` **no funciona**: los certificados TLS se emiten para
> dominios, no para una IP pelada. Para HTTPS usa el dominio `sslip.io` (que
> apunta a la IP) o un dominio propio con Caddy.

### 3.1 Variables de build

`apps/mobile/eas.json` ya trae en `preview` y `production`:

- `EXPO_PUBLIC_API_URL=https://50-6-171-167.sslip.io/v1`
- `EXPO_PUBLIC_SUPABASE_URL=https://fdfgglmknbmcbjuxuwoq.supabase.co`
- `EXPO_PUBLIC_SUPABASE_ANON_KEY=sb_publishable_...`

Son valores públicos (la secret key nunca va en la app) y quedan dentro del
APK, así que no dependen de que exista `.env` en la nube. Si prefieres
gestionarlas con EAS Environment Variables, créalas en el entorno `production`
(por ejemplo con `eas env:create ... --environment production`); si algún día
activas Turnstile, agrega también `EXPO_PUBLIC_TURNSTILE_SITE_KEY` y
`EXPO_PUBLIC_TURNSTILE_HOST` al perfil.

> No uses `apps/mobile/.env.local` para el APK: ese archivo apunta al túnel
> efímero de desarrollo y no se sube a EAS (está ignorado por git).

### 3.2 Vincular el proyecto y compilar el APK de prueba

```bash
npm i -g eas-cli        # o usa npx eas-cli en cada comando
eas login
cd apps/mobile
eas init                # crea/vincula el proyecto y agrega extra.eas.projectId a app.json
eas build --profile preview --platform android
```

- `eas init` pide confirmar el slug `controlia` y escribe `extra.eas.projectId`
  en `app.json`; commitea ese cambio.
- El perfil `preview` genera un **APK** instalable (`buildType: apk`) y entrega
  un link para descargarlo e instalarlo en el teléfono.
- Al terminar, abre la app e inicia sesión: debe conectar a
  `https://50-6-171-167.sslip.io/v1` y a Supabase sin configurar nada más en
  el teléfono.
- Si cambias la URL de la API, vuelve a compilar: el valor queda fijo en el APK.

### 3.3 Play Store

```bash
cd apps/mobile
eas build --profile production --platform android   # genera .aab
eas submit --platform android
```

Antes de publicar: **iconos finales** (`assets/images/icon.png`, adaptive icon 512×512,
splash). `app.json` ya tiene `android.package = "cl.controlia.app"` y `eas.json`
incrementa `versionCode` en producción.

iOS (requiere cuenta Apple, 99 USD/año): `eas build -p ios` + `eas submit -p ios`.

---

## 4. Servicios externos

- **Resend**: verificar `mail.tudominio.com` en el dashboard (MX + SPF + DKIM) o
  seguirás en modo prueba (solo envía a tu propio correo). Actualizar `RESEND_FROM`.
- **Turnstile**: crear widget de producción; site key en la app, secret en la API.
- **Kapso**: API key + phone number id para verificación por WhatsApp.

---

## 5. Checklist final

- [ ] `curl https://50-6-171-167.sslip.io/v1/health` responde `ok`.
- [ ] Registro + verificación por correo funcionan con Resend de producción.
- [ ] Login, venta (`Vender`), caja y sincronización contra Supabase real.
- [ ] `SWAGGER_ENABLED=false` en producción.
- [ ] Iconos finales y `versionCode` correctos.
- [ ] Secrets de Fly cargados; `.env` no versionado.

---

## 6. Solución de problemas

| Síntoma | Causa probable |
|---|---|
| `502` / app "no se pudo conectar" | La máquina está caída o el `EXPO_PUBLIC_API_URL` apunta a un túnel muerto |
| APK dice "No se pudo conectar con la API" | Se compiló con `127.0.0.1`, una IP LAN o un túnel temporal; recompila con la URL pública en `eas.json` |
| APK con `http://50.6.171.167:3001` no conecta | Falta `EXPO_PUBLIC_ALLOW_CLEARTEXT=true` en el perfil o no es ese perfil el compilado |
| `https://50.6.171.167` no funciona | HTTPS sobre IP pelada no tiene certificado válido; usa `https://50-6-171-167.sslip.io` o un dominio propio |
| `curl https://50-6-171-167.sslip.io/v1/health` falla | Caddy no está corriendo o los puertos 80/443 están cerrados en el firewall del VPS |
| `eas build` no encuentra el proyecto | Falta `eas init` o `extra.eas.projectId` en `apps/mobile/app.json` |
| `401` en login | Publishable key incorrecta o `Confirm email` activo en Supabase |
| Errores 503 en endpoints admin | `SUPABASE_SECRET_KEY` ausente o inválida en Fly secrets |
| Build de Fly falla en `npm ci` | `package-lock.json` desactualizado: `npm install` y commitear |
| APK no compila | No compilar en Windows; usar EAS Build |
