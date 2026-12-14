# Despliegue a producción

Guía para publicar Controlia: **API** en Fly.io, **app** con EAS Build y los servicios externos.

## Arquitectura

| Componente | Dónde |
|---|---|
| Supabase (Postgres + Auth + Storage) | Cloud (proyecto `fdfgglmknbmcbjuxuwoq`) |
| API NestJS | Fly.io (`apps/api/Dockerfile`) |
| App Expo | Play Store / APK interno (EAS Build) |
| Correo | Resend |
| WhatsApp | Kapso (opcional) |
| Captcha | Cloudflare Turnstile |

Es un **monorepo**: API y app comparten `packages/domain`. El build de la API usa la
raíz del repo como contexto (ver `fly.toml` y `docker-compose.yml`).

---

## Prerrequisitos

- [flyctl](https://fly.io/docs/flyctl/install/) instalado y con sesión (`fly auth login`).
- Cuenta Expo + `eas-cli` (`npm i -g eas-cli`, `eas login`).
- Dominio propio (recomendado) para correo y, opcionalmente, para la API.

---

## 1. Supabase (checklist)

1. Migraciones de `supabase/migrations/` aplicadas al proyecto de producción.
2. Auth → **Confirm email desactivado** (la verificación la hace la app).
3. Auth → **Minimum password length** ≤ 8 (la app exige 8 + símbolo).
4. Guardar `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` y `SUPABASE_SECRET_KEY`.
5. La secret key **solo** va en la API (Fly secrets); nunca en la app.

---

## 2. API en Fly.io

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

## 3. App con EAS Build

> No compiles el APK en Windows: falla por `MAX_PATH` en CMake/ninja. EAS Build lo hace en la nube.

### 3.1 Variables de build

Se hornean en el bundle; deben apuntar a producción:

```bash
eas env:create --name EXPO_PUBLIC_API_URL --value "https://controlia-api.fly.dev/v1" --environment production
eas env:create --name EXPO_PUBLIC_SUPABASE_URL --value "https://fdfgglmknbmcbjuxuwoq.supabase.co" --environment production
eas env:create --name EXPO_PUBLIC_SUPABASE_ANON_KEY --value "sb_publishable_..." --environment production
eas env:create --name EXPO_PUBLIC_TURNSTILE_HOST --value "tudominio.com" --environment production
eas env:create --name EXPO_PUBLIC_TURNSTILE_SITE_KEY --value "..." --environment production
```

### 3.2 APK de prueba (interno)

```bash
cd apps/mobile
eas build --profile preview --platform android
```

Te entrega un link para instalar en el teléfono y probar el flujo completo.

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

- [ ] `curl https://<api>/v1/health` responde `ok`.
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
| `401` en login | Publishable key incorrecta o `Confirm email` activo en Supabase |
| Errores 503 en endpoints admin | `SUPABASE_SECRET_KEY` ausente o inválida en Fly secrets |
| Build de Fly falla en `npm ci` | `package-lock.json` desactualizado: `npm install` y commitear |
| APK no compila | No compilar en Windows; usar EAS Build |
