# Verificación de cuenta

Código de 6 dígitos enviado por **correo** (Resend) o por **WhatsApp** (Kapso).
El usuario elige el canal justo después de crear su cuenta.

## Cuándo se exige

- **Después del registro**: el alta guarda `needsVerification: true` en
  `user_metadata`. La pantalla `/verify` muestra el selector de canal y no deja
  entrar hasta validar el código.
- **Al cambiar la contraseña**: la pantalla `/password` siempre pide un código
  nuevo por **WhatsApp** (el teléfono registrado), aunque la cuenta ya esté
  verificada.
- **No se pide en cada inicio de sesión.** Un usuario ya verificado entra
  directo con correo y contraseña.

## Canales

| Canal | Destino | Proveedor | Envío |
|---|---|---|---|
| `email` | El correo de la cuenta (`auth.users.email`) | Resend (`POST /emails`) | HTML con el código |
| `whatsapp` | El teléfono del onboarding (`user_metadata.onboarding.phone`) | Kapso (Cloud API de Meta) | texto libre o plantilla `AUTHENTICATION` |

El código va **siempre** al dato registrado en la cuenta, nunca a un dato que el
cliente elija en el momento: así el código confirma la cuenta y no un correo o
teléfono ajenos.

## Flujo del código

1. `/v1/verification/start` con `channel` genera el código con `crypto.randomInt`
   (no `Math.random`), guarda **solo el hash HMAC-SHA256** en `verifications` y
   envía el código por el canal elegido.
2. El usuario escribe el código y `/v1/verification/check` valida el hash con
   `timingSafeEqual`.
3. Si coincide, la API marca `verified_at`, limpia `needsVerification` y guarda
   `verificationChannel` + `phoneVerifiedAt` (WhatsApp) o `emailVerifiedAt`
   (correo) en `user_metadata`. La app sigue el flujo de login/activación.

## Seguridad

- **No existe SHA-5**: SHA es un hash, no cifrado. Se usa **HMAC-SHA256** con
  `VERIFICATION_SECRET` (secreto del servidor).
- Solo se guarda el hash; el código nunca se persiste ni se registra.
- Código generado con `crypto.randomInt` (no `Math.random`).
- Vigencia: **10 minutos**.
- **3 intentos fallidos en 30 segundos** bloquean los intentos durante 30 s
  (`429`). El contador se reinicia al pasar la ventana.
- Máximo **5 envíos por hora** por usuario y canal.
- Comparación con `timingSafeEqual`.
- La verificación es **por usuario**, no por tienda.

## Endpoints

| Método | Ruta | Descripción |
|---|---|---|
| `POST` | `/v1/verification/start` | Genera el código y lo envía por `channel` (`email` \| `whatsapp`) |
| `POST` | `/v1/verification/check` | Valida el código del canal indicado |
| `GET` | `/v1/verification/status?phone=` | Indica si el teléfono ya fue verificado (WhatsApp) |
| `GET` | `/v1/verification/phone` | Teléfono registrado del usuario |

Requieren Bearer de Supabase. `start` y `check` **ignoran** cualquier destino
que envíe el cliente: lo resuelven desde el correo de la cuenta o desde
`user_metadata.onboarding.phone` (con respaldo en `user_metadata.phone`).

## Pantallas

- `/verify`: tras el registro, ofrece elegir **correo** o **WhatsApp** (si la
  cuenta no tiene teléfono, WhatsApp se bloquea con un aviso). Después muestra
  el destino, pide los 6 dígitos, permite reenviar con cuenta regresiva de 30 s,
  cambiar de método y cerrar sesión.
- `/password`: primero exige el código enviado al número registrado y luego
  pide la nueva contraseña dos veces.
- `/forgot-password`: desde el login ("¿Olvidaste tu contraseña?"), pide el
  correo y solicita a Supabase el enlace de recuperación.
- `/reset-password`: recibe el deep link `controlia://reset-password`, valida
  los tokens de recuperación y permite guardar la nueva contraseña.

## Recuperar contraseña desde el login

1. En el login, "¿Olvidaste tu contraseña?" abre `/forgot-password`.
2. La app llama `supabase.auth.resetPasswordForEmail(email, { redirectTo:
   'controlia://reset-password' })`. Supabase envía el correo con su plantilla
   de recuperación.
3. Al abrir el enlace en el teléfono, Android abre Controlia en
   `/reset-password`, la app crea una sesión temporal y pide la nueva
   contraseña. Al guardarla se cierra la sesión y se vuelve al login.

**Configuración obligatoria en Supabase (una vez):** Authentication → URL
Configuration → **Redirect URLs**, agregar:

```text
controlia://reset-password
```

Sin esa URL en la lista, Supabase ignora el `redirectTo` y redirige al Site
URL (por defecto `http://localhost:3000`), por lo que el enlace no vuelve a la
app. También conviene revisar Authentication → Emails → Reset Password que la
plantilla incluya `{{ .ConfirmationURL }}` (es la predeterminada).

## Variables de entorno de la API

```env
VERIFICATION_SECRET=...        # 32 bytes en hex, solo servidor
# WhatsApp (Kapso)
KAPSO_API_KEY=...              # key del proyecto Kapso
KAPSO_PHONE_NUMBER_ID=...      # número emisor (sandbox o propio)
KAPSO_API_URL=https://api.kapso.ai/meta/whatsapp/v24.0
WHATSAPP_TEMPLATE_NAME=        # plantilla AUTHENTICATION aprobada
WHATSAPP_TEMPLATE_LANG=es_ES
# Correo (Resend)
RESEND_API_KEY=...             # API key de Resend
RESEND_FROM=Controlia <onboarding@resend.dev>
# Captcha
TURNSTILE_SECRET_KEY=          # secreto de Cloudflare Turnstile
```

Sin `RESEND_API_KEY`, `start` con `channel=email` responde `503`. Sin las
variables de Kapso, `start` con `channel=whatsapp` responde `503`.

### Captcha (Turnstile)

| Dónde | Qué protege | Configuración |
|---|---|---|
| `POST /v1/verification/start` | gasto de Resend/WhatsApp y envíos masivos | `TURNSTILE_SECRET_KEY` en la API |
| Registro y login | creación masiva de cuentas | dashboard de Supabase |
| Cambio de contraseña | igual que `start` | cubierto por la API |

- Sin `TURNSTILE_SECRET_KEY` la API **no exige** captcha (solo desarrollo).
- Con la variable puesta, `start` exige `captchaToken` válido y responde `400`
  si falta o es inválido.
- En la app, `EXPO_PUBLIC_TURNSTILE_SITE_KEY` activa el widget; sin site key se
  envía un token vacío y la app funciona en local.

Para Supabase: **Authentication → Settings → Bot and Abuse Protection**,
activar *Enable Captcha protection*, proveedor **Turnstile** y pegar el
**secret key**. La app ya envía `captchaToken` en `signUp` y
`signInWithPassword`.

El widget exige un hostname autorizado. La app usa
`EXPO_PUBLIC_TURNSTILE_HOST` (por defecto `localhost`) como origen del WebView;
agrega ese hostname en la configuración del widget en Cloudflare. En producción
usa un dominio propio, por ejemplo `app.controlia.cl`.

### Correo (Resend)

El correo se arma en `verification/resend.ts` (`buildVerificationEmail`): un
HTML sencillo con el código destacado. Para producción, apunta `RESEND_FROM` a
un dominio verificado en Resend y ajusta el remitente.

### Envío por WhatsApp con plantilla

`WHATSAPP_TEMPLATE_NAME` decide el formato del mensaje:

| Valor | Formato | Cuándo funciona |
|---|---|---|
| vacío | texto libre con el código | solo dentro de la ventana de 24 h |
| `controlia_verificacion` | plantilla `AUTHENTICATION` (`COPY_CODE`) | siempre |

Con plantilla, el código viaja en el cuerpo y en el botón OTP, y el texto lo
fija Meta. La respuesta de `start` incluye `channel` y `destination` para saber
a dónde se envió.

Crear la plantilla (requiere negocio verificado y límite ≥ 2.000):

```bash
curl -X POST "https://api.kapso.ai/meta/whatsapp/v24.0/<WABA_ID>/message_templates" \
  -H "X-API-Key: $KAPSO_API_KEY" -H "Content-Type: application/json" \
  -d '{
    "name": "controlia_verificacion",
    "category": "AUTHENTICATION",
    "language": "es_ES",
    "components": [
      { "type": "BODY", "add_security_recommendation": true },
      { "type": "FOOTER", "code_expiration_minutes": 10 },
      { "type": "BUTTONS", "buttons": [{ "type": "OTP", "otp_type": "COPY_CODE" }] }
    ]
  }'
```

La plantilla expira a los 10 minutos, igual que el `CODE_TTL_MS` de la API.
Los errores de Meta se traducen en el mensaje de la API (plantilla no aprobada,
fuera de ventana, número no tester).

## Limitación del sandbox

Con el número de prueba de Kapso solo se puede escribir a los teléfonos
registrados como testers y dentro de la ventana de 24 h. Para clientes reales
hay que conectar el número propio (setup link) y usar plantillas aprobadas por
Meta fuera de esa ventana.
