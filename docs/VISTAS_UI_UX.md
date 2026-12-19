# Controlia — Descripción detallada de cada vista (análisis UI/UX)

Este documento describe **cada vista (pantalla)** de la app móvil **Controlia**
(`apps/mobile`, Expo Router + React Native 0.88 + TypeScript), con su propósito,
estructura, información mostrada, acciones disponibles, estados (carga, vacío,
error, offline, licencia), navegación de entrada/salida y observaciones relevantes
para un análisis **UI/UX**. Está basado en la lectura del código fuente real
(`apps/mobile/src/app/**`, `apps/mobile/src/components/**`, `apps/mobile/src/lib/**`
y `packages/domain`).

> Nota: las cadenas de UI están en **español** y se citan literalmente. La moneda
> es **CLP** formateada con `Intl.NumberFormat('es-CL', { style: 'currency',
> currency: 'CLP', maximumFractionDigits: 0 })` (`money()`); las fechas usan
> `Intl.DateTimeFormat('es-CL', …)`. Locale de fechas `es-CL`; semana empieza en
> lunes en el calendario propio.

---

## 0. Contexto global para el análisis

### 0.1 Producto y plataforma

- **App:** Controlia, "Gestor de tienda mobile-first". Versión declarada en app
  `Controlia 0.1.0`; `app.json` versión `1.0.0`.
- **Stack:** Expo SDK 58, React Native 0.88, **Expo Router** (rutas = archivos en
  `src/app`), `react-native-safe-area-context`, `lucide-react-native` (iconos),
  TanStack Query (con persistencia en AsyncStorage: `PersistQueryClientProvider`,
  `maxAge` 1 semana, `buster: 'v1'`, `staleTime` 30 s, `networkMode: 'offlineFirst'`,
  reintento 1, mutaciones `online`), `expo-secure-store`, `expo-sqlite`.
- **Ruta base:** todas las pantallas cuelgan de un `Stack` con `headerShown: false`
  (encabezados propios dibujados en cada vista), sobre un `SafeAreaProvider`,
  envuelto en `AuthProvider` + `CaptchaProvider`. `StatusBar style="dark"`.
- **Orientación:** `portrait`. **Tema:** solo claro (`userInterfaceStyle: 'light'`).
  **Idioma:** solo español, sin i18n. **Captcha:** Cloudflare **Turnstile** en un
  `WebView` (ver §3.5). **Android `predictiveBackGestureEnabled: false`**.
- **Marca:** nombre `controlia` en minúscula + `brandMark` (cuadrado redondeado
  color primario); en la app no hay logotipo gráfico real, solo la ficha de color.

### 0.2 Arquitectura de navegación

- **Gate global** (`_layout.tsx`, componente `Gate`):
  - Mientras `loading` (sesión Supabase restaurándose) → **pantalla de carga**
    (`ActivityIndicator` grande `size="large"`, color primario, fondo app, sin texto).
  - Sin sesión → `router.replace('/login')`, **excepto** si ya estás en `login`
    o `onboarding`.
  - Con sesión pero `needsPhoneVerification === true`
    (`user_metadata.needsPhoneVerification`) → `router.replace('/verify')`.
  - Con sesión verificada en `login`/`onboarding`/`verify` → `router.replace('/')`.
  - `/password` **no** se protege contra `needsPhoneVerification` explícitamente
    pero requiere sesión.
- **Tabla de rutas** (de `Stack.Screen` en `_layout.tsx`):
  - Tabs raíz: `(tabs)`.
  - `login`, `onboarding`, `verify`, `password`: slide por defecto.
  - **Modales `presentation: 'modal', animation: 'slide_from_bottom'`**:
    `supplier/edit`, `product/edit`, `store/edit`, `category/edit`, `client/edit`,
    `order/new`, `order/deliver`, `order/refund`, `order/reschedule`,
    `supply/new`, `supply/receive`.
  - **`animation: 'slide_from_right'`** (push normal): `store/index`,
    `category/index`, `client/index`, `user/index`, `supply/index`,
    `assistant/index`, `order/[id]`.
- **Tabs** (`(tabs)/_layout.tsx`): barra inferior propia, altura 64 + safe-area
  inferior, fondo `surface`, borde superior `border`, etiqueta 11 px peso 600,
  activo color primario / inactivo `textMuted`. `headerShown: false`.
  `useAutoSync()` se monta aquí (sync automático con licencia al abrir y al volver
  a primer plano, `AppState`, máx. 1 cada 60 s; ver §12.6).
  - `index` — **Resumen** (icono `Home`)
  - `orders` — **Pedidos** (`ShoppingBag`)
  - `products` — **Productos** (`Package`)
  - `suppliers` — **Proveedores** (`Truck`)
  - `more` — **Más** (`UserRound`)

### 0.3 Sistema de diseño (tokens) — `src/theme.ts`

- **Colores:** `background #F4F6F8`, `surface #FFFFFF`, `surfaceMuted #F9FAFB`,
  `text #101828`, `textMuted #667085`, `border #E4E7EC`, `primary #1D6FE8`,
  `primaryDark #1557B8`, `primarySoft #E8F1FE`, `green #12B76A`,
  `greenSoft #E7F8EF`, `amber #F79009`, `amberSoft #FEF4E6`, `red #F04438`,
  `redSoft #FEECEB`, `white #FFFFFF`. Colores extra puntuales: `#93370D`
  (texto ámbar), `#000`/`rgba(0,0,0,0.45)` / `rgba(16,24,40,0.45)` (fondos de
  modal), `#fff`.
- **Spacing:** `xs 4, sm 8, md 12, lg 16, xl 24, xxl 32`. Padding típico de
  contenido `lg`, `gap md`, `paddingBottom xxl`.
- **Radius:** `sm 8, md 12, lg 18, pill 999`.
- **Sombra:** `shadowColor #101828, opacity 0.06, radius 12, offset (0,4),
  elevation 2`. FAB de Clientes usa `#000` opacity 0.2 radius 8 offset (0,4)
  elevation 6. `StyleSheet.hairlineWidth` para separadores.
- **Tipografía (sin fuente custom):** títulos de pantalla 28 px peso 800
  `letterSpacing -0.6`; `SectionTitle` 22 px peso 700 `-0.3`; eyebrow 11 px
  peso 700 `letterSpacing 1`; subtítulos 12–15 px `textMuted`; labels de campo
  13 px peso 600; input 16 px; pistas (`hint`) 12 px `textMuted`; badges 12 px
  peso 600; métricas valor 26 px peso 700; totales 22–24 px peso 800.
  Título grande de Resumen 30 px peso 800 `-0.8`; login 34 px peso 800 `-0.8`.
- **Resumen de pantalla:** `SafeAreaView` + `ScrollView`
  (`keyboardShouldPersistTaps="handled"`, `keyboardDismissMode` por defecto),
  `KeyboardAvoidingView behavior="padding"` (iOS usa `padding`; varias pantallas
  usan `Platform.OS === 'ios' ? 'padding' : undefined`), `RefreshControl` solo en
  Resumen.

### 0.4 Componentes compartidos — `src/components/ui.tsx`

| Componente | Descripción UX |
|---|---|
| `Card` | `View` surface, radius `lg`, padding `lg`, hairline border, sombra. |
| `SectionTitle` | Título + subtítulo opcional + slot `right`. |
| `Button` | `Pressable`, `accessibilityRole="button"`, `minHeight 48`, radius `md`. Variantes `primary` (fondo primario, texto blanco), `secondary` (surface + borde), `ghost` (transparente). Estado `loading` → `ActivityIndicator` **reemplaza el label** y deshabilita; `disabled`/`loading` → `opacity 0.65`; `pressed` → `opacity 0.65`. |
| `Field` | Label 13 px + `TextInput` (minHeight 48, radius `md`, borde, surface, 16 px) + `hint` 12 px. `placeholderTextColor=textMuted`, `autoCapitalize="none"` por defecto. Pasa cualquier prop de `TextInput`. **Sin estado de error visual**. |
| `Badge` | Píldora. Tonos `neutral`, `green`, `amber`, `red`, `blue`. |
| `Metric` | Card con label, valor 26 px, nota 12 px; tonos `neutral/green/amber/red`. `flex:1, minWidth 150`. |
| `EmptyState` | Card centrada: título 18 px peso 700, texto 14 px centrado, slot `action`. |
| `Chip` | Píldora seleccionable; activo → borde + `primarySoft` + `primaryDark`. |
| `Segmented` | Control segmentado (fondo surface, borde, padding 3); segmento activo `primary` + texto blanco. |
| `OfflineBanner` | Banda `amberSoft` + texto `#93370D` 13 px centrado: "Sin conexión. Estás viendo los últimos datos guardados." |
| `DateField` | Ver §2.4. |

### 0.5 Patrones transversales

- **Feedback = `Alert.alert` nativo.** No hay toasts/snackbars ni banners inline
  de error de mutación. Éxito, error de validación, error de red y resultados de
  sync todos van por `Alert`. Copys recurrentes: `Intenta nuevamente.`,
  `No pudimos …`, `…guardado`, `Listo`.
- **Confirmaciones destructivas:** `Alert.alert(título, mensaje, [{Cancelar,
  style:'cancel'}, {…, style:'destructive'}])` para Cancelar pedido, Cancelar
  encargo, Archivar proveedor/tienda/categoría. Botón de confirmación destructivo.
- **Mensajes de error de dominio:** `BusinessError` del paquete `@controlia/domain`
  se muestra `error.message` crudo. Errores de red de la API: `ApiError`
  ("No se pudo conectar con la API. Revisa tu conexión.", "La API tardó demasiado
  en responder.", `Error N`, o `error` del servidor). `401` reintenta una vez
  renovando token Supabase; `refreshToken` fatal → `signOut({scope:'local'})`.
- **Accesibilidad:** `accessibilityRole="button"` (Button, DateField, FAB, toggles),
  `accessibilityLabel` en `DateField` (`"label: fecha formateada"` / `"… sin fecha"`),
  `accessibilityLabel="Foto del producto/proveedor"`, `accessibilityLabel="Crear
  cliente"` (FAB). **Sin** `accessibilityState`, `accessibilityHint`, labels en
  iconos puros, roles de `switch`/`tab`, ni `accessibilityLiveRegion`. `hitSlop`
  8 en enlaces pequeños. No hay modo oscuro ni escalado de fuente específico.
- **Encabezado propio:** botón "Volver"/"Más"/"Pedidos"/"Clientes" con `ChevronLeft`
  (hitSlop vía padding 4 px), título 28 px, `SafeAreaView edges` top/bottom.
- **Botones de carga:** label cambia ("Entrando…", "Creando…", "Guardando…",
  "Sincronizando…", "Probando…", "Activando…", "Registrando…", "Archivando…",
  "Ajustando…", "Recibiendo…", "Leyendo foto…", "Obteniendo…", "Cargando…") y se
  deshabilitan; `loading` muestra spinner en vez de texto.
- **Botones deshabilitados:** `opacity 0.65`. No hay estilo de `focus`.
- **Datos frescos:** todas las pantallas de datos usan `useQuery(['shop', userId],
  getShop)`; las mutaciones escriben `queryClient.setQueryData(['shop', …])`.
  Las pantallas no refrescan solas salvo sync; `order/[id]` muestra
  "Pedido no encontrado" si el id no está en el snapshot.

---

## 1. Inventario completo de vistas

| # | Vista | Ruta | Archivo | Tipo | Título mostrado |
|---|---|---|---|---|---|
| 0 | Carga inicial | — | `app/_layout.tsx` | pantalla de gate | (sin texto) |
| 1 | Login | `/login` | `app/login.tsx` | raíz | `controlia` + "Tu tienda, en orden." |
| 2 | Onboarding | `/onboarding` | `app/onboarding.tsx` | raíz | pasos 1–7 + "Revisa tu correo" |
| 3 | Verificar WhatsApp | `/verify` | `app/verify.tsx` | raíz | "Verifica tu WhatsApp" / "Falta tu teléfono" |
| 4 | Cambiar contraseña | `/password` | `app/password.tsx` | raíz | "Cambiar contraseña" / "Falta tu teléfono" |
| 4b | Captcha Turnstile | modal global | `components/turnstile.tsx` | modal | "Verificación de seguridad" |
| 5 | Resumen | `/` `(tabs)/index` | `app/(tabs)/index.tsx` | tab | "Tu tienda, en orden." |
| 6 | Pedidos | `/orders` | `app/(tabs)/orders.tsx` | tab | "Pedidos" |
| 7 | Productos | `/products` | `app/(tabs)/products.tsx` | tab | "Productos" (Catálogo/Precios) |
| 8 | Proveedores | `/suppliers` | `app/(tabs)/suppliers.tsx` | tab | "Proveedores" |
| 9 | Más | `/more` | `app/(tabs)/more.tsx` | tab | "Más" |
| 10 | Nuevo pedido | `/order/new` | `app/order/new.tsx` | modal | "Nuevo pedido" / "Prepara tu primera venta" |
| 11 | Detalle de pedido | `/order/[id]` | `app/order/[id].tsx` | push | `PEDIDO #NNNN` + cliente / "Pedido no encontrado" |
| 12 | Registrar entrega | `/order/deliver` | `app/order/deliver.tsx` | modal | "Registrar entrega" / "Sin unidades reservadas" |
| 13 | Registrar devolución | `/order/refund` | `app/order/refund.tsx` | modal | "Registrar devolución" / "No hay unidades por devolver" |
| 14 | Cambiar fecha de pago | `/order/reschedule` | `app/order/reschedule.tsx` | modal | "Cambiar fecha de pago" |
| 15 | Nuevo / Editar producto | `/product/edit` (`?id=`) | `app/product/edit.tsx` | modal | "Nuevo producto" / "Editar producto" |
| 16 | Nuevo / Editar proveedor | `/supplier/edit` (`?id=`) | `app/supplier/edit.tsx` | modal | "Nuevo proveedor" / "Editar proveedor" |
| 17 | Tiendas | `/store` | `app/store/index.tsx` | push | "Tiendas" / "Tu primera sucursal" |
| 18 | Nueva / Editar tienda | `/store/edit` (`?id=`) | `app/store/edit.tsx` | modal | "Nueva tienda" / "Editar tienda" |
| 19 | Categorías | `/category` | `app/category/index.tsx` | push | "Categorías" / "Organiza tu catálogo" |
| 20 | Nueva / Editar categoría | `/category/edit` (`?id=`) | `app/category/edit.tsx` | modal | "Nueva categoría" / "Editar categoría" |
| 21 | Clientes | `/client` | `app/client/index.tsx` | push | "Clientes" / "Tu comunidad empieza aquí" |
| 22 | Nuevo / Editar cliente | `/client/edit` (`?id=`) | `app/client/edit.tsx` | modal | "Nuevo cliente" / "Editar cliente" |
| 23 | Encargos | `/supply` | `app/supply/index.tsx` | push | "Encargos" / "Todo lo que falta, bajo control" |
| 24 | Encargar faltantes | `/supply/new` (`orderId`,`variantId`) | `app/supply/new.tsx` | modal | "Encargar faltantes" / "No quedan faltantes por encargar" |
| 25 | Recibir encargo | `/supply/receive` (`id`) | `app/supply/receive.tsx` | modal | "Recibir encargo" / "Encargo cerrado" |
| 26 | Usuarios y accesos | `/user` | `app/user/index.tsx` | push | "Usuarios" / acceso restringido |
| 27 | Asistente con IA | `/assistant` | `app/assistant/index.tsx` | push | "Asistente" / "Configura tu asistente" / "Función con licencia" |
| 27b | Selector de modelo | modal dentro de 27 | `app/assistant/index.tsx` | modal | `Modelo · {proveedor}` |

---

## 2. Elementos compartidos y micro-vistas

### 2.1 `Segmented` / `Chip` / `Badge` — lenguaje de selección y estado

- `Chip`: filtros, categorías, proveedores, unidad, método de pago, referral…
- `Segmented`: Pestaña Catálogo/Precios, precio Costo+%/Precio directo, Sobre
  costo/Sobre venta, redondeo, Paga ahora/Paga después.
- `Badge` por pedido (§4.2/§5.2), por proveedor (Activo/Archivado), categoría
  (Activa/Archivada), tienda (Principal/Archivada), encargo (En camino/Recibido/
  Cancelado), licencia (Activa/Inactiva), "Stock bajo", "Premium".
- `Badge tone="red"` definido pero **no usado** en ninguna pantalla (uso real:
  `neutral/green/amber/blue`).

### 2.2 `Field` — campos de texto

Convenciones observadas: `autoCapitalize="words"` en nombres; `autoCapitalize=
"none"` + `autoCorrect={false}` en SKU; `keyboardType="email-address"` +
`autoComplete="email"`; `keyboardType="phone-pad"`; `keyboardType="number-pad"`
(dígitos); `keyboardType="numbers-and-punctuation"` (coordenadas, ajustes con
signo); `keyboardType="decimal-pad"` (porcentajes); `keyboardType="url"`; `secureTextEntry`
+ `autoComplete="new-password"|"password"`; `maxLength={6}` (código); `multiline`
con `textAlignVertical:'top'`; `returnKeyType="next"|"done"`. **Sin** `inputMode`,
`keyboardAppearance`, `spellCheck`, `autoFocus` salvo código y nombre de cliente.
**Sin** `onSubmitEditing`/encadenado de campos (`returnKeyType="next"` no enfoca
el siguiente). Las entradas numéricas se sanitizan manualmente
(`digitsOnly`, `decimalOnly`, `signedInteger` en producto; regex en otros).

### 2.3 Estados vacíos / errores / carga

`EmptyState` con título + texto + acción. Textos por pantalla detallados en cada
sección. `ActivityIndicator` para carga. Pull-to-refresh solo en **Resumen**.
Skeletons no usados.

### 2.4 `DateField` — selector de fecha propio

- Entrada de solo lectura (`Pressable`) con `CalendarDays`, valor `AAAA-MM-DD`
  formateado `formatDateKey` ("vie 5 dic 2026"), placeholder **"Elegir fecha"**;
  `accessibilityLabel`. `optional` muestra "Quitar fecha" + "Sin fecha".
- **Modal** transparente `animationType="fade"`, fondo `rgba(0,0,0,0.45)`,
  hoja inferior centrada; cierre por backdrop, `X`, o `onRequestClose`.
- Título "Elegir fecha"; **atajos** Hoy / Mañana / +7 días / +15 días;
  mes anterior/siguiente; mes "enero 2026" capitalizado; días de semana
  **L M M J V S D** (lunes primero); hoy con borde; seleccionado relleno;
  `pick` cierra. `hint` opcional.
- Usado en: Nuevo pedido (Fecha de compromiso), Cambiar fecha de pago, Encargar
  faltantes (Llegada estimada). **No** hay entrada manual de texto de fecha en la
  app (aunque validación `AAAA-MM-DD` existe por compatibilidad).
- **Créditos UX:** `parseDateKey` valida fechas reales; `formatDate` protege
  contra valores inválidos.

---

## 3. Autenticación y acceso

### 3.0 Contexto compartido de sesión

- `AuthProvider` restaura sesión Supabase desde `SecureStore` (con *chunking*),
  escucha `onAuthStateChange`, renueva token al volver a primer plano
  (`AppState 'active'` → `supabase.auth.getSession()`).
- `needsPhoneVerification` = `user_metadata.needsPhoneVerification === true`.
- `markVerified()` pone `needsPhoneVerification: false` + `phoneVerifiedAt`.
- `signOut()`: `supabase.auth.signOut()`, **`clearAssistantConfig()`** (borra API
  key del asistente de SecureStore), `queryClient.clear()`, `persister.removeClient()`.
- `configured` = `supabaseConfigured` (hay URL + anon key); sin configurar, login
  muestra aviso y no intenta conectar; onboarding también valida.
- **Propietario vs colaborador:** `app_metadata.shop_owner`. `activeOwner` =
  `shop_owner` o propio id. `isOwner = !session?.user.app_metadata?.shop_owner`
  (controla "Usuarios y accesos" en Más y la vista `/user`).
- **Onboarding materialización:** `applyPendingOnboarding` crea la **primera
  tienda local** (`store.save`, `isDefault: true`, nombre no duplicado
  case-insensitive) con nombre/dirección/teléfono del onboarding; marca
  `onboardingAppliedAt`. `name`, `phone`, `referral`… viajan en
  `user_metadata.onboarding`. `phone` → teléfono registrado para verificación
  (`user_metadata.onboarding.phone`, respaldo `user_metadata.phone`).
- **Captcha Turnstile** disponible para login, registro, verificación y cambio de
  contraseña (§3.5).
- **Correo ya registrado:** el paso 1 del onboarding consulta
  `POST /v1/users/email-check` (público, solo `{ exists }`, 20 consultas/min por
  IP). Si el correo ya tiene cuenta, no deja avanzar, marca el campo en rojo y
  ofrece "Iniciar sesión". Se repite la comprobación antes de `signUp` por si el
  correo cambió al volver al paso 1.

### 3.1 Login — `/login` (`app/login.tsx`)

- **Propósito:** acceso de usuario existente; entrada a "Crear cuenta".
- **Contenido:** `brandMark`, `controlia`, "Tu tienda, en orden.", subtítulo
  "Inventario, pedidos, entregas y cobros desde tu teléfono."; card con:
  - Correo electrónico (`email-address`, `autoComplete=email`, placeholder
    `persona@correo.cl`)
  - Contraseña (`secureTextEntry`, `autoComplete=password`, placeholder "Tu contraseña")
  - Botón **"Iniciar sesión"** / "Entrando…" (`loading`, deshabilitado)
  - Aviso ámbar **"Configuración pendiente"** si `!configured`, con instrucción
    `.env` (`EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`,
    `EXPO_PUBLIC_API_URL`)
  - Fila inferior "¿No tienes cuenta?" + **"Crear cuenta"** → `/onboarding`.
- **Acciones / validación:** si `!configured` → Alert "Falta configurar Supabase";
  si falta correo/contraseña → Alert "Faltan datos"; `requestCaptcha()` (§3.5)
  antes de `signIn(email, password, captchaToken)`. Error → Alert "No pudimos
  iniciar sesión" + mensaje; auth normaliza a **"Correo o contraseña incorrectos."**
  (o error de captcha: "No pudimos validar la verificación de seguridad. Intenta
  de nuevo."). `busy` resetea en `finally`.
- **UX notable:** **no hay "Olvidé mi contraseña"** (la recuperación no existe
  en la app; `/password` exige sesión + código WhatsApp). No hay checkbox
  "recordarme". No hay `accessibilityLabel` en campos (el `label` visible sirve).
  `KeyboardAvoidingView` + `keyboardShouldPersistTaps`.
- **Salida:** éxito → gate redirige a `/` (o `/verify` si `needsPhoneVerification`).

### 3.2 Onboarding (registro deslizable) — `/onboarding` (`app/onboarding.tsx`)

- **Propósito:** registro guiado en **7 pasos** + materializar primera tienda;
  vender funciones premium como información.
- **Estructura:** encabezado con `brandMark`, `controlia`, **"Paso N de 7"**,
  **barra de progreso** (7 segmentos, `dotActive` hasta el paso actual).
  **Scroll horizontal `pagingEnabled`** (deslizar cambia paso;
  `onMomentumScrollEnd` sincroniza `step`; `goTo` hace `scrollTo`). Cada página
  scroll vertical propia. `KeyboardAvoidingView`.
- **Pie fijo:** **"Atrás"** (secundario, paso > 0), **"Continuar"** (primary;
  último paso → **"Crear mi cuenta"** / "Creando cuenta…"), hint
  "Desliza o usa Continuar." / último: "Las funciones premium se activan con una
  licencia.". `canContinue` por paso; `disabled={!canContinue || busy}`.
- **Pasos** (`STEP_TITLES`):
  1. **Crea tu cuenta** — "Con tu cuenta podrás usar Controlia en este teléfono.";
     Correo electrónico; Contraseña (**mín. 12 caracteres**, hint "Usa al menos 12
     caracteres.", `autoComplete=new-password`); Repite la contraseña.
     Requiere email regex + `password.length >= 12` + coincidencia.
  2. **Tus datos de contacto** — "Así sabemos a quién contactar. Solo el nombre
     es obligatorio."; Nombre completo (`autoCapitalize=words`, requerido);
     Teléfono (`phone-pad`, placeholder `+56 9 1234 5678`, opcional).
     **El teléfono aquí es el que recibirá el código de verificación por
     WhatsApp.** No hay validación de formato de teléfono.
  3. **Tu tienda** — "Crea tu primera tienda. Puedes agregar sucursales
     después."; Nombre de la tienda (requerido); Dirección (opcional);
     Teléfono de la tienda (opcional).
  4. **¿Cómo supiste de Controlia?** — chips `REFERRAL_OPTIONS`: Instagram,
     TikTok, Facebook, Google, Recomendación de un amigo, Feria o evento, **Otro**;
     si **Otro**, campo "Cuéntanos". Requerido (Otro requiere texto).
  5–7. **Slides premium bloqueados** (`PremiumSlide`, `PREMIUM`):
     - **Agentes de venta** — icono Users; bullets Accesos por agente / Permisos
       por rol / Seguimiento de ventas.
     - **Integración con IA** — icono Sparkles; "Un asistente que responde sobre
       tu inventario, pedidos y cobros usando tus propios datos."; bullets
       Preguntas en lenguaje natural / Resumen de ventas y deudas / Solo lectura.
     - **Detección con foto** — icono ScanLine; "Toma una foto y completa
       productos o proveedores automáticamente."; bullets Lee etiquetas y códigos /
       Completa la ficha / Guarda la imagen en tu teléfono.
     Cada uno con badge ámbar **"Premium"** (`Lock`), card ámbar **"Esta función
     está bloqueada. Podrás activarla más adelante con una licencia desde
     Más → Sincronización."**, y hint "Mientras tanto, puedes usar inventario,
     pedidos y clientes sin costo."
- **Envío:** `requestCaptcha()`; `supabase.auth.signUp({email, password,
  options.data={onboarding, needsPhoneVerification:true}, captchaToken?})`.
  - Si `data.session` → `router.replace('/')` (gate luego fuerza `/verify` por
    `needsPhoneVerification`).
  - Si no hay sesión (confirmación por correo) → estado **"Revisa tu correo"**
    (`CheckCircle2` verde): "Enviamos un enlace de confirmación a {email}.
    Confírmalo y luego inicia sesión."; botones **"Ya confirmé, iniciar sesión"**
    → `/login`, **"Reenviar correo"** (`supabase.auth.resend type=signup`, Alert
    "Correo reenviado"/"No pudimos reenviar"). Sin SafeArea edges extra.
- **Errores:** "No pudimos crear tu cuenta" + mensaje; traducción amigable:
  captcha → "No pudimos validar la verificación de seguridad. Intenta de nuevo.";
  registro deshabilitado (`signup|not allowed|disabled|registro`) → "El registro
  está deshabilitado en este momento. Pide acceso al administrador."; sin
  Supabase → "Falta configurar Supabase".
- **UX notable:** pasos 5–7 no piden input; no se puede volver atrás desde
  "Revisa tu correo"; los datos del formulario se mantienen en estado; no se
  guarda progreso si la app se cierra. Inconsistencia de mínimo de contraseña:
  **12** aquí vs **8** en `/password` vs **12** para crear colaborador en `/user`
  vs no expuesta en login.

### 3.3 Verificación obligatoria de WhatsApp — `/verify` (`app/verify.tsx`)

- **Propósito:** verificación de teléfono **obligatoria tras registro**; bloquea
  el resto de la app hasta completar (gate).
- **Contexto seguridad (backend):** código de **6 dígitos**, **HMAC-SHA256**,
  vigencia **10 min**, **3 intentos fallidos en 30 s → 429 (30 s bloqueo)**,
  **máx. 5 envíos/hora**, comparación `timingSafeEqual`, **solo hash**,
  `crypto.randomInt`, siempre al **teléfono registrado** (`onboarding.phone` /
  `phone`); `POST /v1/verification/start|check`, `GET /v1/verification/phone`.
  Captcha Turnstile en `start`. (Ver `docs/VERIFICATION.md`.)
- **Estructura:** `SectionTitle` "Verifica tu WhatsApp" / "Enviamos un código al
  número con el que te registraste."; card:
  - Teléfono registrado **`+{digits}`** (22 px peso 700 centrado; solo lectura;
    `Cargando…` mientras carga; **no editable**; hint "Por seguridad, el código
    solo se envía a este número.")
  - Campo **"Código de 6 dígitos"** (`number-pad`, `maxLength 6`, placeholder
    `123456`, `autoFocus`, sanitiza no-dígitos, trunca a 6)
  - **"Verificar"** / "Verificando…" (`disabled` mientras `sending`)
  - **"Reenviar código"** ghost / **"Reenviar en Ns"** / "Enviando…"
    (`disabled` con `cooldown>0 || sending`; cooldown 30 s tras envío y tras 429)
  - hint "El código vence en 10 minutos. Si fallas 3 veces, deberás esperar 30
    segundos antes de volver a intentar."
  - Acción inferior **"Cerrar sesión"** ghost.
- **Comportamiento:** al montar resuelve teléfono (metadata → `GET
  /verification/phone`), **envía automáticamente** una vez (`started` ref),
  `startVerification(token, captchaToken)`, cooldown 30, Alert "Código enviado"
  "Revisa tu WhatsApp. Vence en 10 minutos.". `verify()` valida `/^\d{6}$/`;
  `checkVerification`; `markVerified()`; `router.replace('/')`. Error 429 →
  cooldown 30. Alerts "No pudimos enviar el código" / "No pudimos verificar" /
  "Código incompleto".
- **Estado "Falta tu teléfono"** (`missing`): sin `SafeArea` extras; "Necesitamos
  el número con el que te registraste para enviarte el código."; "Tu cuenta no
  tiene un teléfono guardado. Contacta a soporte para actualizarlo y vuelve a
  iniciar sesión."; **"Cerrar sesión"**. **No existe UI para añadir/editar
  teléfono** → usuario sin teléfono queda bloqueado salvo soporte.
- **No pide verificación en cada login**; usuario ya verificado entra directo.
- **UX notable:** no hay `autoComplete="one-time-code"`; no auto-submit al
  completar 6 dígitos; no se muestra si el envío usó plantilla vs texto; el
  temporizador no muestra el estado `sending` inicial; no hay reenvío de número.

### 3.4 Cambiar contraseña — `/password` (`app/password.tsx`)

- **Propósito:** cambio de contraseña **con verificación por WhatsApp siempre**
  (aunque la cuenta ya esté verificada); requiere sesión.
- **Flujo 2 pasos** (`step`):
  - **Paso `code`:** título "Cambiar contraseña" / "Primero confirmamos tu
    teléfono con un código de WhatsApp."; teléfono `+{…}`; código 6 dígitos;
    **"Verificar"**; **"Reenviar código"** ghost con cooldown 30 s; hint global
    "El código se envía siempre al número con el que te registraste.". Misma
    mecánica de `/verify` (auto-envío al montar, `getVerificationPhone`,
    `requestCaptcha` + `startVerification`, 429→cooldown, strings "Código
    incompleto"/"No pudimos verificar"/"No pudimos enviar el código"). **No hay
    "Cerrar sesión"** aquí. **No hay back propio** (navegación del sistema).
  - **Paso `password`:** **Nueva contraseña** + **Repite la contraseña**
    (`secureTextEntry`, `autoComplete=new-password`); **"Guardar contraseña"** /
    "Guardando…". Validación: `password.length >= 8` ("Contraseña corta" "Usa al
    menos 8 caracteres.") — **distinto de los 12 del registro**; coincidencia
    ("No coinciden"). `supabase.auth.updateUser({password})`; Alert
    "Contraseña actualizada"; `router.back()`.
- **Estado "Falta tu teléfono"** (`missing`): "Necesitamos el número registrado
  para enviarte el código."; "Contacta a soporte para actualizarlo antes de
  cambiar la contraseña."
- **Entrada:** Más → "Cambiar contraseña".
- **UX notable:** mínimo **8** vs **12** en registro; no se pide contraseña
  actual (la verificación es por WhatsApp); no hay indicador de fortaleza; no hay
  "ver contraseña"; los Alerts de éxito no tienen botón "Volver" (`router.back`
  automático en cambio de contraseña; no en verificación WhatsApp de este paso).

### 3.5 Modal de captcha Turnstile — `components/turnstile.tsx` (`CaptchaProvider`)

- **Propósito:** verificación anti-bot antes de login/registro/envío de código.
- **Implementación:** `Modal` transparente `animationType="fade"`, fondo
  `rgba(0,0,0,0.45)`, card centrada maxWidth 420; **WebView** cargando HTML con
  Cloudflare `api.js` explícito; `sitekey` `EXPO_PUBLIC_TURNSTILE_SITE_KEY`;
  `theme:'auto'`, `language:'es'`, `baseUrl https://${EXPO_PUBLIC_TURNSTILE_HOST ||
  localhost}`, `javaScriptEnabled`, `domStorageEnabled`, `originWhitelist ['*']`.
- **Textos:** "Verificación de seguridad" / "Confirma que eres una persona. Suele
  ser automático."; errores "La verificación expiró. Intenta de nuevo." /
  "No pudimos completar la verificación. Intenta de nuevo." / "No pudimos cargar
  la verificación. Revisa tu conexión." / "No pudimos cargar la verificación.";
  botones **"Reintentar"** + **"Cancelar"**; `ActivityIndicator`. `onRequestClose`
  → cancelar. **"Verificación cancelada."**
- **Semántica:** token único 5 min; se pide nuevo por envío; **sin site key no se
  muestra modal y se resuelve token vacío** (dev local); `request()` rechaza al
  cancelar. El cancelar propaga error a la acción que lo invocó (login/registro/
  reenvío) → Alert de la pantalla.
- **UX notable:** aparece *encima* de cualquier pantalla, no integrado en el
  formulario; no hay estado "verificando…" en el botón que lo disparó más allá
  del `busy` existente; dependencia de WebView + script externo Cloudflare.

### 3.6 Pantalla de carga inicial (root `_layout`)

- `View` flex-1 `background`, `ActivityIndicator size="large" color=primary`,
  sin texto; se muestra mientras `loading` de sesión. (Splash de Expo previo con
  fondo blanco + `splash-icon` 200 px; `app.json`.)

---

## 4. Pestañas principales

### 4.1 Resumen — `/` (`app/(tabs)/index.tsx`, `DashboardScreen`)

- **Propósito:** panel inicial "Tu tienda, en orden."; salud económica + pedidos
  recientes + inventario; acceso rápido implícito (tabs).
- **Offline:** `OfflineBanner visible={net.isConnected === false}` arriba.
  **Pull-to-refresh** (`RefreshControl`, `query.refetch`, `tintColor=primary`).
- **Encabezado:** eyebrow fecha `Intl es-CL` weekday+day+month `.toUpperCase()`
  (`MIÉRCOLES, 30 DE NOVIEMBRE DE 2026`); H1 **"Tu tienda, en orden."** 30 px
  800; subtítulo "Todo lo que necesitas para llevar el ritmo de tu negocio."
- **Estados:** cargando inicial (`isLoading && !shop`): `ActivityIndicator` +
  "Preparando tu tienda…". Error sin datos (`isError && !shop`): `EmptyState`
  "No pudimos cargar tu tienda" + `error.message` / "Revisa tu conexión e intenta
  nuevamente.". Con datos cacheados + error, sigue mostrando datos y añade
  "Datos del {formatDateTime(dataUpdatedAt)} · sin conexión con la API".
  Section "Datos del {formatDateTime(dataUpdatedAt)}".
- **4 métricas** (`Metric`, grid wrap min 150; `padStart(2,'0')`):
  1. **Por cobrar** `money(pendingTotal)` — suma `total` de pedidos no
     cancelados sin `paidAt`; nota **"N pagos vencidos"** si `dueDate < today()`
     (`tone=red`) else "Sin pagos vencidos".
  2. **Pedidos pendientes** N — `status==='pending'`; nota "Por preparar o entregar".
  3. **Unidades faltantes** N — suma `missing(order)`; nota "Por conseguir";
     `tone=amber` si >0 else `green`.
  4. **Unidades disponibles** N — suma `max(0, stock - reserved)` por variante;
     nota "Listas para vender"; `green`.
- **Últimos pedidos** (`SectionTitle`, subtitle "Una mirada a tus ventas más
  recientes."): 5 más recientes por `number desc`; card `cliente.name ?? 'Cliente'`;
  meta `#NNNN · {status==='pending' ? 'Pendiente' : status}` (**aquí el estado
  crudo `delivered/cancelled` no se traduce**, a diferencia de la lista Pedidos);
  total; `ChevronRight`. **No es pulsable en esta vista.** `EmptyState`
  "Tu primer pedido empieza aquí" "Cuando registres una venta, podrás seguir su
  entrega y su pago desde la app.".
- **Tu inventario** card: Productos registrados (`variants.length`, **productos =
  variantes**), Clientes, Pedidos entregados (`status==='delivered'`).
- **UX notable:** métricas no son accionables (no navegan); estados de pedido
  inconsistentes ("Pendiente" vs badge derivado "Listo para entregar"/"Faltan N");
  no hay acceso directo a "Nuevo pedido" en Resumen (está en Pedidos); idioma
  final "Tu tienda, en orden." coincide con login.

### 4.2 Pedidos — `/orders` (`app/(tabs)/orders.tsx`, `OrdersScreen`)

- **Propósito:** lista operativa de pedidos; creación; filtrado/búsqueda;
  acceso al detalle.
- **`SectionTitle`** "Pedidos" / "De lo que te pidieron a lo que ya entregaste."
- **Entradas para crear:** botón primario **"Nuevo pedido"** → `/order/new`;
  al final fila **"Crear pedido"** (`Plus`); `EmptyState` acción **"Crear
  pedido"**. (Tres entradas para lo mismo.)
- **Búsqueda:** `TextInput` placeholder "Buscar cliente, pedido o producto…";
  match `#num`, cliente, nombres de líneas; case-insensitive (`toLocaleLowerCase`).
- **Filtros** (`Chip`, scroll horizontal): **Todos / Pendientes / Listos /
  Con faltantes / Entregados** (`all|pending|ready|missing|delivered`):
  - `pending`: `status==='pending'`
  - `ready`: pendiente **y** `missing(order)===0`
  - `missing`: `missing(order)>0` (**cualquier estado**)
  - `delivered`: `status==='delivered'`
  - Cancelados solo aparecen en `all`.
- **Orden:** `number desc`. **Sin paginación ni virtualización.**
- **`OrderCard`** (`Pressable` → `/order/[id]`): cliente 16 px 700; meta
  `#NNNN · {formatDate(createdAt)}`; total `money`; `ChevronRight`.
  Badges fila wrap:
  - Estado: **Cancelado** (neutral) / **Entregado** (green) / **Faltan N**
    (amber) / **Listo para entregar** (blue).
  - Pago (si no cancelado): **Pagado** (green) / **Vencido** (amber, `dueDate <
    today()` sin `paidAt`) / **Por cobrar** (amber). (Nótese: en orden no
    cancelado sin pago, siempre amber; "Vencido" vs "Por cobrar".)
- **Estados:** `query.isLoading` → `EmptyState` "Cargando pedidos…"; sin
  resultados → `EmptyState` **"Sin pedidos en esta vista"** "Prueba otra búsqueda
  o cambia el filtro." (hay pedidos) o **"El comienzo de una nueva venta"**
  "Crea tu primer pedido y sigue su entrega y su pago." + "Crear pedido" (no hay
  pedidos). **Sin pull-to-refresh ni offline banner.**
- **UX notable:** sin skeleton; sin `keyboardDismissMode`; chips scrollables sin
  fade; filtro + búsqueda combinables.

### 4.3 Productos — `/products` (`app/(tabs)/products.tsx`, `ProductsScreen`)

- **Propósito:** catálogo de **variantes** + gestión de **precios masivos**.
- **`SectionTitle`** "Productos" / "Catálogo, existencias y precios de venta."
- **`Segmented`** interno: **Catálogo** / **Precios** (`tab`). **Búsqueda**
  siempre visible; filtra `variantLabel + SKU`, case-insensitive. **No** filtra
  categoría, proveedor, stock bajo, activo/inactivo.
- **Tab Catálogo:**
  - Botón **"Nuevo producto"** → `/product/edit`.
  - Cargando → `EmptyState` "Cargando inventario…"; sin resultados → **"Sin
    coincidencias"** "Prueba con otro nombre, SKU o atributo."; sin productos →
    **"Tu catálogo empieza aquí"** "Agrega tu primer producto con costo, margen y
    existencias." + "Agregar producto". (Acción repetida con "Nuevo producto".)
  - Card por variante (`Pressable` → editar): `name`, `variantLabel`
    (atributos `nombre: valor` unidos, o `size/color`, o "Sin atributos"), `SKU …`
    si hay, precio `money(price)`; stats 3 columnas **En tienda / Reservadas /
    Disponibles** (`stock`, `reserved(shop,id)`, `stock-reserved`, verde si >0
    amber si ≤0); `Badge` **"Stock bajo"** (amber) si `minStock!==undefined &&
    available <= minStock`. **Sin imagen de producto en la lista.**
- **Tab Precios (`PricingPanel`):** "Precios masivos por margen sobre costo o
  sobre venta, con redondeos e historial".
  - Sin variantes → `EmptyState` "Sin productos para valorizar" "Agrega productos
    con precio de compra para calcular su precio de venta."
  - **Margen rápido** card: "Elige un porcentaje y márcalo para los productos
    filtrados."; input numérico + **"Aplicar"**; presets **10/20/30/40/50%**;
    "Calcular como" `Segmented` **Sobre costo / Sobre venta** (`markup|margin`);
    "Redondeo" **Exacto / A 100 / A 500 / Termina en 990** (`none|100|500|990`);
    **"Seleccionar todos"** (solo con `purchasePrice`) / **"Limpiar"**;
    `{N} seleccionados`. Aplicar bulk **selecciona + rellena %** para variantes
    filtradas con costo; margen inválido (<0 / no numérico) → Alert "Margen
    inválido".
  - Card por variante: checkbox 22 px (**deshabilitado si no hay costo**;
    `checkDisabled`; `disabled` opacity .7); nombre/`variantLabel`;
    `Costo {money|'sin registrar'} · Actual {money}`; icono `Tag`.
    - Sin costo → `Badge` ámbar **"Registra el costo para calcular"**.
    - Con costo → **Nuevo margen %** (input, default `profitPercent`) + **Precio
      nuevo** `money(salePrice(cost, value, mode, rounding))` o `—`; preview
      cliente; errores de cálculo → `—`.
  - **"Guardar precios (N)"** (`variant.prices` command; `loading` "Guardando…";
    `disabled` si `selectedIds.length===0`). Selección solo cuenta con costo.
    Éxito → Alert "Precios actualizados" + limpia selección. Error → Alert
    "No pudimos actualizar". **Historial** de este panel no se muestra aquí
    (el historial por producto está en Editar producto).
- **UX notable:** dos botones para crear; `selected` no se filtra cuando cambia
  la búsqueda (pero `selectedIds` se calcula sobre `variants` filtrados — **un
  producto seleccionado y luego filtrado fuera deja de contar**); margen "Porcentaje"
  permite decimales con `,`/`.`; sin confirmación antes de aplicar precios
  masivos; tab Precios no persiste.

### 4.4 Proveedores — `/suppliers` (`app/(tabs)/suppliers.tsx`, `SuppliersScreen`)

- **Propósito:** lista de proveedores con contacto y ubicación; acceso a editar.
- **`SectionTitle`** "Proveedores" / "Contacto, productos que suministra y
  ubicación en el mapa." (la descripción menciona "productos que suministra" pero
  **la lista no muestra productos asociados**).
- **Botón** **"Nuevo proveedor"** → `/supplier/edit`.
- **Card** (`Pressable` → editar; `inactive` opacity .6): icono `Truck` en caja
  `primarySoft`; `name`; `contactName`; `Badge` **Activo/Archivado**; `phone`
  (`Phone`); ubicación: **pulsable** abre Maps (`openMaps`, `event.stopPropagation`)
  `lat.toFixed(4), lng.toFixed(4) · {km} km` (distancia a tienda principal
  activa, haversine, 1 decimal) o **"Sin ubicación registrada"**.
  **Incluye archivados**, sin filtro.
- **Estados:** "Cargando proveedores…"; `EmptyState` **"Aún no hay proveedores"**
  "Agrega el primero con su contacto y ubicación. Podrás abrirla en Maps con un
  toque." + "Agregar proveedor"; extra fila **"Crear proveedor"** cuando vacío.
- **UX notable:** sin búsqueda; sin separación Activos/Archivados; sin
  pull-to-refresh; distancia solo si tienda principal tiene coords.
- **Importante offline:** `supplier.*` **no** usa cola local; `sendCommand` va
  directo a la API. Sin red → Alert "No pudimos guardar/archivar…". Ver §12.6.

### 4.5 Más — `/more` (`app/(tabs)/more.tsx`, `MoreScreen`)

- **Propósito:** hub de cuenta, configuración, licencia, sync, navegación a
  módulos secundarios; cerrar sesión.
- **`SectionTitle`** "Más" / "Cuenta, configuración y estado de la app."
- **Menú card** (`Pressable` + `ChevronRight`, divisor hairline, iconos):
  1. **Asistente con IA** (`Sparkles`) → `/assistant`
  2. **Cambiar contraseña** (`KeyRound`) → `/password`
  3. **Clientes** (`Users`) → `/client`
  4. **Encargos** (`Package`) → `/supply`
  5. **Tiendas y sucursales** (`Store`) → `/store`
  6. **Categorías y atributos** (`Tags`) → `/category`
  7. **Usuarios y accesos** (`UserPlus`) → `/user` — **solo `isOwner`**
- **Sincronización card:** header "Sincronización" + badge **Activa/Inactiva**
  (green/amber, `…` cargando); `GET /entitlement`.
  - Activa: "Respaldo automático"; hint "Los cambios se sincronizan al abrir la
    app y al volver a primer plano."; **"Sincronizar ahora"** (secundario,
    "Sincronizando…") → `syncShop`; éxito Alert **"Sincronizado"** "Tus datos
    quedaron respaldados." o **"Sincronizado con avisos"** + hasta 3 errores
    `failed`; error "No pudimos sincronizar". Actualiza cache `['shop']`.
  - Inactiva: "Solo en este teléfono"; hint "Activa una licencia para respaldar
    la tienda y usarla en varios dispositivos. La IA propia también requiere
    licencia."; `Field` **Código de licencia** (placeholder `CONTROLIA-TEST-2026`,
    `autoCapitalize=characters`); **"Activar licencia"** / "Activando…" →
    `POST /entitlement/redeem`; éxito Alert **"Licencia activada"** "La
    sincronización automática y la IA quedaron habilitadas." + limpia campo;
    error "No pudimos activar". Entitlement cacheado `['entitlement', userId]`.
- **Sesión card:** email + `Supabase configurado` / `Supabase sin configurar`.
- **API card:** `API_URL` + hint "En un dispositivo físico usa la IP LAN de tu
  computador.". (Diagnóstico orientado a desarrollador, expuesto a usuarios.)
- **Versión card:** `Controlia 0.1.0` + "Lectura offline incluida con los últimos
  datos sincronizados.".
- **"Cerrar sesión"** secundario → `signOut()`. `marginTop`.
- **UX notable:** métricas `API_URL`/Supabase no relevantes para usuario final;
  no hay tema, idioma, ayuda, privacidad; `isOwner` nombre invertido; no hay
  estado offline; no hay lista de dispositivos.

---

## 5. Pedidos (pantallas apiladas)

### 5.1 Nuevo pedido — `/order/new` (`app/order/new.tsx`, `NewOrderScreen`; modal)

- **Propósito:** crear un pedido (venta) en un paso: cliente + productos + pago.
- **Encabezado:** back "Volver"; H1 "Nuevo pedido".
- **Estado vacío:** si no hay clientes **o** variantes activas → `EmptyState`
  **"Prepara tu primera venta"** "Necesitas al menos un cliente y un producto
  con stock."; acciones **"Agregar cliente"** → `/client/edit`, **"Agregar
  producto"** (secundario) → `/product/edit`. (Dice "con stock" pero **no exige
  stock > 0**; solo `active !== false`.)
- **Card Cliente** ("Cliente" + **"Nuevo cliente"** `Plus` → `/client/edit`):
  **chips** con todos los clientes; **sin búsqueda**; selección única;
  `client.id` no vacío.
- **Card Productos:** **todas** las variantes activas, **sin búsqueda**; fila:
  `name`, `variantLabel`, `money(price) · N disponibles`; **stepper**
  `Minus`/`Plus` 32 px, cantidad mínimo 0, **sin máximo**; `Badge` ámbar
  **"N quedarán faltantes"** si `quantity > available` (stock − reserved).
- **Card Pago:** `Segmented` **Paga ahora / Paga después** (`paymentMode`);
  "Método" chips **Efectivo / Transferencia**; si "Paga después" → `DateField`
  **"Fecha de compromiso"** (default hoy + 7 días; validación `AAAA-MM-DD`; si
  "Paga ahora" se envía `dueDate=today()`); `Field` multiline **Notas**.
  **Si paga ahora**, se registra pago en la creación con `method`; si después,
  queda por cobrar.
- **Card Total** "Total del pedido" `money(total)` (precio unitario × cantidad,
  sin impuestos).
- **"Crear pedido"** (`order.create`, idempotente `Crypto.randomUUID`;
  `disabled={!clientId || !lines.length}`; "Creando…"; offline-first local).
  Validación previa: "Selecciona un cliente.", "Agrega al menos un producto.",
  "Ingresa una fecha válida (AAAA-MM-DD).". Error → Alert "No pudimos crear el
  pedido". **Éxito → `router.replace(/order/{nuevo})`** (detalle, reemplaza
  modal; elige el `number` máximo).
- **UX notable:** sin cupón/descuento; sin edición de precio por línea; sin
  búsqueda de cliente/producto; sin guardar borrador; sin confirmación previa;
  permite vender sin stock; dos entradas de cliente ("Nuevo cliente" no vuelve
  con selección automática); `KeyboardAvoidingView`.

### 5.2 Detalle de pedido — `/order/[id]` (`app/order/[id].tsx`, `OrderDetailScreen`)

- **Propósito:** ver todo sobre un pedido y ejecutar acciones de ciclo de vida.
- **Back** "Pedidos". **`PEDIDO #NNNN`**; cliente; "Creado el {formatDate} ·
  Vence {formatDate(dueDate)}".
- **Badges:** estado Cancelado/Entregado/Faltan N/Listo para entregar +
  Pagado/Por cobrar (no cancelado). (Aquí pendiente **no** se etiqueta
  "Pendiente".)
- **Card Productos:** por línea `name`, `lineAttributes` (`a / b`), `N entregadas
  · N solicitadas · N reservadas`, precio + `xN`. **"Encargar faltantes"** si
  pendiente **y** `quantity - delivered - reserved - outstanding > 0` →
  `/supply/new?orderId&variantId`. **Total**; si reembolsos: **"Reembolsado X ·
  saldo Y"**.
- **Card Notas** si `order.notes`.
- **Acciones** (orden):
  - `pending` → **"Registrar entrega"** → `/order/deliver?id`.
  - `canPay` (`!paidAt && !cancelled`) → **"Registrar pago"** (secundario):
    **Alert nativo** "Método de pago ¿Cómo recibiste el pago?" Cancelar /
    **Efectivo** / **Transferencia** → `payment.record` (`reference: ''`;
    **pago total**; sin referencia editable; sin pagos parciales) + **"Cambiar
    fecha de pago"** (ghost) → `/order/reschedule?id`.
  - `canRefund` (`paidAt && !cancelled && alguna línea con entregadas - devueltas
    > 0`) → **"Registrar devolución"** ghost → `/order/refund?id`.
  - `pending && !paidAt` → **"Cancelar pedido"** ghost + **Alert destructivo**
    "Cancelar pedido ¿Se liberarán las reservas y se cerrarán los encargos
    pendientes.?" Volver / **Cancelar pedido** → `order.cancel`.
  - Cualquier acción → Alert "Listo El pedido quedó actualizado." / "No pudimos
    actualizar". **Sin edición del pedido**, sin borrado permanente.
- **Card Entregas** (`Truck`): fecha + unidades por entrega. **Card Devoluciones**
  (`Wallet`): fecha · monto · motivo. Historial de fecha de pago
  (`dueHistory`) **no se muestra** aquí.
- **Pedido no encontrado** `EmptyState` + back. `id` desconocido sin error.
- **UX notable:** pago vía Alert nativo sin referencia; sin distinguir vencido
  en el detalle; cancelar solo si no pagado; sin timeline visual; sin
  skeleton; botones apilados sin jerarquía visual clara (primary + secondary +
  ghost).

### 5.3 Registrar entrega — `/order/deliver` (`app/order/deliver.tsx`; modal)

- **Propósito:** registrar entrega parcial/total de unidades **reservadas**.
- **Header:** back; "Registrar entrega"; "Solo puedes entregar unidades
  reservadas. El pedido sigue pendiente mientras falten productos."
- `pendingLines` = líneas con `reserved > 0`. Por línea `name`, `lineAttributes`,
  `N disponibles para entregar`, `Field` **Cantidad** (`number-pad`, **default =
  reservado**, sin maxLength; no se impide >reservado en UI; dominio valida).
- **Confirmar entrega** (`order.deliver`; "Registrando…"; `disabled` sin líneas;
  "Indica al menos una unidad para entregar."; no se envían líneas con 0).
  Éxito `router.back()`. Error "No pudimos registrar la entrega".
- **Vacío** `EmptyState` "Sin unidades reservadas" "Registra stock o recibe un
  encargo antes de entregar." (+ botón confirmar deshabilitado).
- **UX notable:** sin stepper; sin "Entregar todo"; validación solo dominio; sin
  resumen previo; `KeyboardAvoidingView`.

### 5.4 Registrar devolución — `/order/refund` (`app/order/refund.tsx`; modal)

- **Propósito:** registrar devolución de unidades entregadas + reembolso.
- **Header:** "Registrar devolución"; "Solo unidades ya entregadas. El reembolso
  se calcula con el precio original del pedido."
- `refundable` = `delivered - returned(order, variantId) > 0`. Por línea:
  `name`, `lineAttributes`, `N disponibles · {money(price)} c/u`; `Field`
  **Cantidad** (`number-pad`, placeholder `0`, default vacío, sin max);
  `Switch` **"Vuelve al inventario"** (`restock`, trackColor primary).
- Card: **Método del reembolso** chips **Efectivo / Transferencia**;
  `Field` **Motivo** (placeholder "Cambio de talla, producto defectuoso…",
  **requerido** "Ingresa el motivo de la devolución."); `Field` **Referencia
  (opcional)**; **"Reembolso estimado"** `money(Σ qty × price)`.
- **Confirmar reembolso** (`refund.create`, `restock`, `method`, `reason`,
  `reference`; "Registrando…"; "Indica al menos una unidad a devolver.";
  `router.back()`; "No pudimos registrar la devolución"). Vacío `EmptyState`
  "No hay unidades por devolver" "Solo se pueden devolver unidades entregadas y
  aún no reembolsadas.".
- **UX notable:** total estimado no se acota al saldo restante en UI (dominio
  valida); no se muestran reembolsos previos en esta pantalla; sin confirmación
  extra (acción destructiva financiera sin Alert adicional); `Switch` no tiene
  label propio.

### 5.5 Cambiar fecha de pago — `/order/reschedule` (`app/order/reschedule.tsx`; modal)

- **Propósito:** cambiar `dueDate` sin registrar pago.
- **Header:** "Cambiar fecha de pago"; "La fecha anterior queda en el historial.
  Esto no registra un pago."
- `DateField` **"Nueva fecha de compromiso"** prefilled con `order.dueDate`.
  **"Guardar fecha"** (`payment.reschedule`, validación `AAAA-MM-DD`, "Ingresa la
  fecha como AAAA-MM-DD."; "Guardando…"; `router.back()`; "No pudimos cambiar
  la fecha"). `id` param.
- **UX notable:** no se muestra la fecha anterior; no mínima fecha; no historial
  aquí.

---

## 6. Catálogo

### 6.1 Nuevo / Editar producto — `/product/edit` (`app/product/edit.tsx`, `ProductEditScreen`; modal)

- **Propósito:** alta/edición de **variante** (producto genérico con atributos,
  precios, stock) + acciones inmediatas de foto IA y stock. `id` param opcional
  (`existing`).
- **Header:** back; **"Nuevo producto" / "Editar producto"**.
- **Card "Escanear con IA":** hint "Fotografía el producto, su empaque o la
  etiqueta de precio. Primero se lee el texto visible y, si no alcanza, se
  interpreta la imagen."; **foto previa** (`Image` 190 px cover, `accessibilityLabel
  "Foto del producto"`, restaura última foto guardada); **"Tomar foto"**
  (secundario, `camera`, permiso; "Leyendo foto…") + **"Elegir imagen"** (ghost,
  `library`). **Siempre guarda foto local** (archivo + base64 SQLite, ~1024 px,
  JPEG ~0.6, máx ~7 MB b64; sync solo con licencia; no es campo del producto);
  **IA requiere licencia + API key del Asistente + red**: sin licencia Alert
  "Requiere licencia…" + **"Ir a Más"**; sin key Alert "Falta configurar la IA…"
  + **"Ir a Asistente"**; `assistantScan kind='product'`, 90 s. Resultado:
  Alert **"¿Es este producto?"** summary + "Texto leído" + "Precio visible…" +
  "Se completarán solo los campos vacíos. Revisa costo y margen antes de
  guardar." **No/Sí, completar**; merge solo vacíos; categoría por nombre;
  atributos. Error "No pudimos leer la foto". (Advertencia aunque en realidad
  puede llenar campos vacíos, no todos.)
- **Card "Producto":** **Nombre*** (requerido "Ingresa el nombre del producto.");
  **SKU** placeholder `Automático: SKU-XXXX` + hint "Déjalo vacío y se asigna el
  siguiente SKU automáticamente." (`nextSku`); `autoCapitalize=characters`;
  **Código de barras** `number-pad`; **Categoría** chips **Sin categoría** +
  categorías activas (al elegir, se rellenan atributos de la categoría preservando
  valores); hint sin categorías.
- **Card "Atributos":** "Agregar"; filas Nombre + Valor + borrar (`Trash2`);
  vacío → hint "Sin atributos: sirve para productos únicos. Agrega talla, color,
  formato, voltaje, etc.". Al guardar solo atributos completos. **Sin
  variantes múltiples por atributo** (una variante = un conjunto de atributos).
- **Card "Precio":** `Segmented` **Costo + % / Precio directo** (`priceInput`).
  - Siempre **Precio de compra (CLP)** dígitos (requerido en modo fórmula; en
    directo "Precio de compra (opcional, CLP)" para calcular ganancia).
  - **Costo + %:** **% de ganancia sobre costo / % de margen sobre venta**
    (`decimal-pad`, `,`→`.`, un decimal); `Segmented` **Sobre costo / Sobre
    venta**; **Redondeo** **Exacto/100/500/990**; `salePrice` preview.
    Requiere costo>0 + % (`Ingresa el precio de compra.`, `Ingresa el
    porcentaje de ganancia.`).
  - **Precio directo:** **Precio de venta (CLP)** dígitos (`Ingresa el precio
    de venta.`); redondeo `Math.round`; opcionalmente `profitPercent` inferido.
  - **Preview card** `primarySoft`: "Precio de venta calculado / Precio de
    venta", `money`, placeholder "Ingresa costo y %" / "Ingresa el precio de
    venta", **"Ganas X · Y% del precio"**.
- **Card "Historial de precios"** (solo edición): últimos **8** `priceChanges`
  (fecha+hora es-CL, "Margen sobre venta / Ganancia sobre costo · % · redondeo",
  de X→Y, **Y rojo si baja**, `line-through`; negativo `colors.red`); vacío hint.
  **No muestra historial de stock** (aunque `movements` existe en dominio).
- **Card "Inventario":** **Stock mínimo** dígitos; creación → **Unidades
  iniciales**; edición → **Stock actual** + **Agregar / quitar unidades**
  (entero con signo; `stock.adjust`, **"Ajustar stock"** inmediato, separado de
  "Guardar producto"; Alert "Stock actualizado"; hint "Cada ajuste queda en el
  historial de movimientos."); **Unidad** chips **Unidad / Kilogramo / Litro /
  Metro** (`unit|kg|l|m`).
- **"Guardar producto"** (`variant.save`; `variantId` si edición; `priceSource`
  direct/fórmula; `minStock`; `categoryId`; `supplierId` (sin UI); attributes;
  `sku`/`barcode`; `stock` inicial solo creación; "Guardando…"). Éxito
  `router.back()`; si crea + hay foto pendiente → `updatePhotoEntity`. Error
  "No pudimos guardar".
- **UX notable:** **sin selector de proveedor** en producto (`supplierId` se
  preserva oculto; variable `suppliers` calculada sin uso); **sin activar/
  desactivar producto** (`active` no editable); **sin archivar/borrar producto**;
  **sin eliminar foto**; **sin editar precio unitario por línea**; `rounding`
  no se restaura al editar; dos acciones con efecto inmediato (stock, foto IA)
  dentro de un formulario con efecto diferido (guardar); sin `autoComplete`
  off en todos; historial incompleto.

### 6.2 Nuevo / Editar proveedor — `/supplier/edit` (`app/supplier/edit.tsx`, `SupplierEditScreen`; modal)

- **Propósito:** alta/edición de proveedor (contacto, fiscal, pago, ubicación,
  notas, foto IA); archivar. `id` param opcional.
- **Requiere red** (cloud-first; `sendCommand` directo a API; sin cola offline).
- **Header:** back; **"Nuevo proveedor" / "Editar proveedor"**.
- **Card "Escanear con IA":** "Toma una foto de la tarjeta, letrero o documento
  del proveedor. Primero se lee el texto visible y, si no alcanza, se
  interpreta la imagen."; foto previa; **"Tomar foto"/"Elegir imagen"**; misma
  mecánica licencia+key (`kind='supplier'`); merge solo vacíos; Alert **"¿Es
  este proveedor?"**; foto local siempre; sync con licencia. **Sin botón de
  quitar foto.** (Sin `pendingPhotoId`; foto no se vincula a la entidad nueva
  automáticamente aquí, a diferencia de producto.)
- **Card "Datos de contacto":** **Nombre*** (requerido "Ingresa el nombre del
  proveedor."); **Persona de contacto**; **Teléfono** (`phone-pad`); **Correo**
  (`email-address`); **RUT**; **Sitio web** (`url`); **Condiciones de pago**
  (placeholder "30 días, contado…"); **Plazo de entrega (días)** `number-pad`;
  **Notas** multiline. (Campos vacíos se envían como `""`.)
- **Card "Ubicación":** hint "Guarda la ubicación para abrirla en Maps y
  calcular la distancia desde tu tienda principal."; **Dirección**; **Latitud /
  Longitud** 2 columnas (`numbers-and-punctuation`, placeholders `-33.4489`,
  `-70.6693`); ambas juntas o ninguna ("Ingresa latitud y longitud juntas, o
  ninguna."); si hay coords → `MapPin` verde `lat.toFixed(5), lng.toFixed(5) ·
  ±N m`; **"Usar mi ubicación"** (`expo-location`, permiso foreground; accuracy
  `Balanced`; rellena coords 6 decimales + accuracy; **reverse geocoding**
  rellena Dirección si vacía; permiso denegado → Alert "Permiso de ubicación";
  error → "Ubicación no disponible"); **"Abrir en Maps"**; **"Quitar ubicación"**.
- **"Guardar proveedor"** (`supplier.save`, cloud; `accuracy`; "Guardando…";
  `router.back()`; "No pudimos guardar"). Edición → **"Archivar proveedor"**
  ghost + Alert destructivo ("Dejará de aparecer como activo, pero su historial
  se conserva.") → `supplier.archive`. **Sin reactivar.**
- **UX notable:** latitud/longitud como texto sin mapa embebido; RUT sin
  validación; teléfono/correo sin validación; sin verificación de duplicados;
  errores de red claros vía Alert.

### 6.3 Categorías — `/category` (`app/category/index.tsx`, `CategoriesScreen`; push)

- **Propósito:** listar categorías + definir atributos pedidos al crear producto.
- Back "Más". `SectionTitle` "Categorías" / "Define los atributos que se piden al
  crear un producto.". **"Nueva categoría"**; al final **"Crear categoría"**.
- Card (`Pressable`→editar; inactive opacity .6): `name`; atributos `a · b` o
  "Sin atributos"; **N productos** (`variants.categoryId`, incluye inactivos);
  `Badge` **Activa/Archivada**. **Sin filtro**. Cargando "Cargando categorías…";
  vacío `EmptyState` **"Organiza tu catálogo"** "Una categoría define atributos
  como talla, color, formato o voltaje." + "Crear categoría".
- **UX notable:** dos botones; no reordenar; no ver productos de la categoría.

### 6.4 Nueva / Editar categoría — `/category/edit` (`app/category/edit.tsx`, `CategoryEditScreen`; modal)

- **Propósito:** crear/editar categoría; archivar.
- `Field` **Nombre** (requerido "Ingresa el nombre de la categoría.");
  `Field` **Atributos** (texto separado por **comas**, `split(',')`, hint "Sepáralos
  con coma. Se pedirán al crear un producto de esta categoría."). **"Guardar
  categoría"** (`category.save`); edición → **"Archivar categoría"** ghost +
  Alert **"Solo se puede archivar si ningún producto la está usando."** →
  `category.archive`. `router.back()`. **Sin reactivar.**
- **UX notable:** atributos como CSV en un solo campo; sin chips; sin preview;
  sin indicación de productos que usan atributos al renombrar.

---

## 7. Tiendas / sucursales

### 7.1 Tiendas — `/store` (`app/store/index.tsx`, `StoresScreen`; push)

- **Propósito:** listar sucursales con contacto, horario, ubicación.
- Back "Más". `SectionTitle` "Tiendas" / "Sucursales, contacto, horario y
  ubicación.". **"Nueva tienda"** + al final **"Crear tienda"**.
- Card (`Pressable`→editar; inactive opacity .6): icono `Store`; `name`;
  dirección `address, commune, city` o "Sin dirección"; `Badge` **Principal**
  (blue) o **Archivada** (neutral); mapa pulsable **Abrir en Maps** o "Sin
  ubicación registrada". **Sin filtro**. Cargando "Cargando tiendas…"; vacío
  **"Tu primera sucursal"** "Agrega la tienda principal con su dirección y
  ubicación para abrirla en Maps." + "Agregar tienda".
- `isDefault` tienda **principal** (referencia distancias + por defecto); si se
  archiva la principal, el dominio elige otra (ver Alert).

### 7.2 Nueva / Editar tienda — `/store/edit` (`app/store/edit.tsx`, `StoreEditScreen`; modal)

- **Propósito:** alta/edición; archivar.
- **Card "Datos de la tienda":** **Nombre*** (requerido "Ingresa el nombre de la
  tienda."); **Dirección**; **Comuna / Ciudad** 2 col; **Teléfono**; **Correo**;
  **Horario** (texto libre, placeholder "Lun a Sáb · 10:00 a 20:00"); **Notas**;
  `Switch` **"Tienda principal"** + hint "Se usa como referencia para distancias
  y como tienda por defecto.".
- **Card "Ubicación":** Latitud/Longitud 2 col + ambas juntas; `MapPin` verde;
  **"Usar mi ubicación"** (permiso; reverse geocode rellena dirección/ciudad/
  comuna si vacíos); **"Abrir en Maps"**; **"Quitar ubicación"**.
- **"Guardar tienda"** (`store.save`, `isDefault`; "Guardando…"; `router.back`;
  "No pudimos guardar"). Edición → **"Archivar tienda"** ghost + Alert
  destructivo "Dejará de estar activa. Si era la principal, se elegirá otra." →
  `store.archive`. **Sin reactivar.**
- **UX notable:** no hay gestión explícita de "desarchivar"; no hay mapa; no hay
  orden; `hours` libre sin estructura.

---

## 8. Clientes

### 8.1 Clientes — `/client` (`app/client/index.tsx`, `ClientsScreen`; push)

- **Propósito:** lista de clientes con saldo; acceso a crear/editar.
- Back "Más". `SectionTitle` "Clientes" / "Contacto, historial de pedidos y saldo
  pendiente.". **"Nuevo cliente"** + **FAB** `Plus` 58 px (elevación;
  `accessibilityLabel="Crear cliente"`; `accessibilityRole="button"`).
- **Búsqueda** "Buscar por nombre, teléfono o correo…" sobre `name phone email`.
- Card (`Pressable`→editar): avatar `UserRound`; `name`; `phone || 'Sin teléfono'`
  + `email`; derecha **N pedidos** (no cancelados) + `money(pendiente)`
  (**no pagado** entre no cancelados; **no se restan reembolsos**); **no
  distingue vencido**. Cargando "Cargando clientes…"; vacío **"Sin coincidencias"**
  / **"Tu comunidad empieza aquí"** "Agrega a tu primer cliente para empezar a
  registrar pedidos." + "Agregar cliente". `paddingBottom 110` para FAB.
- **UX notable:** no hay historial de pedidos en la lista; pendiente no
  clicable; no hay cancelados.

### 8.2 Nuevo / Editar cliente — `/client/edit` (`app/client/edit.tsx`, `ClientEditScreen`; modal)

- **Propósito:** alta/edición de cliente con **progresivo disclosure**.
- **Header:** back "Clientes"; **"Nuevo cliente" / "Editar cliente"**; subtitle
  "Solo necesitas el nombre. El resto es opcional." / "Actualiza los datos de
  contacto."; avatar centrado `UserRound`.
- **Campos obligatorios:** **Nombre \*** (`autoFocus` en nuevo, `returnKeyType
  next`, `canSave`); **Teléfono** (`phone-pad`, hint "Sirve para contactarlo por
  pedidos y cobros."). **Opcionales** tras toggle **"Agregar más datos
  (opcional)" / "Ocultar datos opcionales"** (`ChevronDown/Up`, `accessibilityRole
  button`; auto-abierto si hay datos extra al editar): **Correo**, **Dirección**,
  **RUT** (`12.345.678-9`), **Observaciones** multiline ("Preferencias, tallas,
  referencias…").
- **Pie fijo:** **"Guardar cliente"** / "Guardando…"; en nuevo también
  **"Guardar y crear otro"** secundario (`client.save`, `again`; al éxito limpia
  form, colapsa extras, Alert "Cliente guardado Puedes agregar otro sin salir.";
  no `router.back`). Error "No pudimos guardar". **Sin borrar cliente.**
- **UX notable:** teléfono sin validación; RUT sin validación; sin duplicar
  verificación; no se usa `returnKeyType` enviar; `KeyboardAvoidingView` iOS.

---

## 9. Encargos (pedidos a proveedor para completar faltantes)

### 9.1 Encargos — `/supply` (`app/supply/index.tsx`, `SuppliesScreen`; push)

- **Propósito:** seguimiento de `Supply` "lo que viene en camino para completar
  pedidos".
- Back "Más". `SectionTitle` "Encargos" / "Lo que viene en camino para completar
  pedidos.".
- `supplies` invertido (últimos primero). Card icono `Package`; producto;
  `#NNNN · cliente`; **N de M recibidas · llega {formatDate(eta)}**; `Proveedor:
  X`. `Badge` **Cancelado / Recibido / En camino**. `closed` = cancelado o
  completo → sin acciones. Acciones: **Recibir** (secundario) → `/supply/receive?
  id`, **Cancelar** ghost + Alert destructivo ("Se cerrará la parte pendiente. Lo
  ya recibido queda en inventario.") → `supply.cancel`. Error "No pudimos
  cancelar". Cargando "Cargando encargos…"; vacío `EmptyState` **"Todo lo que
  falta, bajo control"** "Desde un pedido con faltantes puedes encargar
  productos y seguir su llegada." + **"Ir a pedidos"**.
- **Sin crear encargo desde aquí** (solo desde Detalle de pedido → "Encargar
  faltantes"; aunque el vacío sugiere "Desde un pedido con faltantes…").
- **UX notable:** no hay filtro por estado; cancelado/recibido siguen listados.

### 9.2 Encargar faltantes — `/supply/new` (`app/supply/new.tsx`, `NewSupplyScreen`; modal)

- **Propósito:** crear `Supply` para una línea faltante de un pedido.
- Params `orderId`, `variantId`. Back; "Encargar faltantes"; subtitle
  `variantLabel · N unidades por encargar`.
- `remaining` = `quantity - delivered - reserved - outstanding(...)`. Si `remaining
  > 0`:
  - `Field` **Unidades a encargar (máx. N)** `number-pad`, placeholder N
    (default N; `1..remaining` entero; "Indica una cantidad entre 1 y N.")
  - `DateField` **Llegada estimada (opcional)** `optional`
  - `Field` **Costo unitario (opcional)** `number-pad`
  - **Proveedor** chips **Sin proveedor** + proveedores activos; hint "Crea
    proveedores desde la pestaña Proveedores para asociarlos."
  - **"Registrar encargo"** (`supply.create`, `eta`, `supplierId?`, `unitCost?`;
    "Creando…"; `router.back`; "No pudimos crear el encargo").
- Sin faltantes → `EmptyState` **"No quedan faltantes por encargar"** "Todas las
  unidades ya están reservadas o encargadas.".
- **UX notable:** `unitCost` no informa ganancia; no vincula proveedor-por-
  producto; no crea proveedor inline.

### 9.3 Recibir encargo — `/supply/receive` (`app/supply/receive.tsx`, `ReceiveSupplyScreen`; modal)

- **Propósito:** registrar recepción parcial/total.
- Back; "Recibir encargo"; `{remaining} unidades pendientes. El stock se suma y
  se reserva primero para el pedido de origen.`.
- `remaining` = `quantity - received`. `Field` **Cantidad recibida (máx. N)**
  `number-pad`, placeholder N, default N, `1..remaining`. **"Confirmar recepción"**
  (`supply.receive`, `router.back`, "Recibiendo…", "No pudimos recibir el
  encargo"). Cerrado → `EmptyState` **"Encargo cerrado"** "Ya se recibieron todas
  las unidades o el encargo fue cancelado.". `remaining <= 0` deshabilita vía
  vacío.

---

## 10. Usuarios y accesos

### 10.1 Usuarios — `/user` (`app/user/index.tsx`, `UsersScreen`; push)

- **Propósito:** crear accesos **colaboradores** sobre la misma tienda.
- Back "Más". `SectionTitle` "Usuarios" / "Accesos compartidos para trabajar
  sobre la misma tienda.".
- `isOwner = !app_metadata.shop_owner`. **Solo propietaria**:
  - Notice `ShieldCheck` "La cuenta creada verá los mismos clientes, productos,
    pedidos y cobros. No podrá crear otros usuarios."
  - `Field` **Correo electrónico** (validación regex, `autoCapitalize=none`);
    `Field` **Contraseña inicial** (`secureTextEntry`, **mín. 12**, placeholder
    "Mínimo 12 caracteres"); **"Crear acceso"** / "Creando…" → `POST /v1/users`
    (Bearer; solo propietario en servidor); éxito Alert "Acceso creado Comparte
    la contraseña con {email} de forma segura." + limpia; error "No pudimos
    crear el acceso"; no-owner check local "Acceso restringido Solo la
    administradora puede crear usuarios."
- **No propietaria:** `UserPlus` + "Solo la administradora de la tienda puede
  crear usuarios." (sin formulario).
- **UX notable:** **no lista usuarios existentes**; **no revocación/suspensión**;
  **no roles**; contraseña inicial manual sin generador; **no** "Contraseña
  corta"/registro automático de colaborador por WhatsApp; pantalla alcanzable
  por no-propietario vía URL aunque menú se oculte (muestra restringido);
  naming "administradora" vs "propietario". `shop_owner` marca colaborador.
- **Si la pantalla no es alcanzable por menú** (`isOwner` false en Más) sigue
  mostrando restringido. Roles reales de producto premium "Permisos por rol"
  **no implementados** (onboarding lo vende como premium bloqueado).

---

## 11. Asistente con IA — `/assistant` (`app/assistant/index.tsx`, `AssistantScreen`; push)

- **Propósito:** chat de **solo lectura** sobre la tienda con **API key propia**
  del usuario; configuración; escaneo IA comparte proveedor/modelo/key.
- **Licencia:** tras configuración, si `entitlement.data.active === false` →
  `EmptyState`-like card **"Función con licencia"** "La IA con tu propia API key
  requiere una licencia activa. Actívala en Más → Sincronización." + **"Ver
  licencia"** → `/more`. (Se puede **configurar sin licencia**; el gate aparece
  después.) Construido con `<Card>`, no `EmptyState`.
- **Offline:** `net.isConnected === false` → banda ámbar "Sin conexión. El
  asistente necesita internet; los datos siguen disponibles en las otras
  pestañas."; `send` → Alert "Sin conexión". Loading inicial `ActivityIndicator`.
- **Configuración (`AssistantSetup`, subvista `editing || !config`):**
  `SectionTitle` "Configura tu asistente" / "Usa tu propia API key. Se guarda
  cifrada en el dispositivo y viaja solo por HTTPS; la API no la conserva."
  - **Proveedor** chips `PROVIDERS`: **OpenAI, OpenRouter, Groq, DeepSeek,
    Mistral, Together** (`PROVIDER_LABELS`). `DEFAULT_MODELS` por proveedor.
  - **Modelo** `Pressable` + `ChevronDown` → **modal `pickerOpen`** §11.3;
    `Otro modelo…` → **`customModel`** + `Field` "Identificador del modelo".
  - `Field` **API key del proveedor** `secureTextEntry`, `autoCapitalize=none`,
    placeholder `sk-…`; hint "La clave se usa por request y no se guarda en la
    base de datos ni en los registros del servidor.". **SecureStore**
    `controlia.assistant.config`. **No validación de formato.**
  - **"Probar conexión"** secundario (`assistantTest`, `X-LLM-Key`, `POST
    /assistant/test`; "Probando…"; si devuelve `models` abre picker con lista
    fetched + "Conexión correcta. Elige un modelo de la lista del proveedor…";
    si no `models` Alert "Conexión correcta"; error "No pudimos conectar";
    sin key "Falta la API key"; sin modelo "Falta el modelo").
  - **"Comenzar"** / "Guardando…" guarda config y entra a chat (`onSaved`;
    `key` vacío → `config=null` → sigue setup). **"Volver al chat"** ghost si
    había config. **"Olvidar clave en este dispositivo"** ghost (`clearAssistantConfig`).
    **No hay botón "Cancelar" en primera configuración.**
- **Chat:**
  - **Header:** back **"Más"** (`ChevronLeft` + router.back); **"Asistente"**;
    subtitle `{proveedor} · {modelo}`; **"Configurar"**.
  - **Notice** `Sparkles` "Solo lectura. Teléfonos y correos de clientes se
    envían enmascarados."
  - **Saludo** inicial: "Hola. Puedo revisar ventas, stock, pedidos, clientes,
    proveedores y tiendas. ¿Qué quieres saber?". **Sin persistencia** de
    conversación (`useState`); se resetea al reentrar; **sin timestamps**; sin
    limpiar chat; sin copiar; sin markdown rendering (texto plano); burbujas
    `maxWidth 88%`, usuario primary/white derecha, asistente surface/border
    izquierda; `key={role-index}`.
  - **Sugerencias** (solo `messages.length===1`): chips `SUGGESTIONS`: "¿Qué se
    vendió hoy?", "¿Qué productos están bajo stock mínimo?", "¿Quién me debe
    plata?", "¿Qué pedidos están pendientes de entrega?", "Resumen del mes".
  - **Busy:** `ActivityIndicator` + "Consultando tu tienda…".
  - **Input bar:** `TextInput` multiline `maxLength=1000`, placeholder "Pregunta
    sobre tu tienda…"; **send** `ArrowUp` 44 px circular; `disabled={!input.trim()
    || busy}`; `KeyboardAvoidingView`; keyboard listeners ajustan padding;
    auto-scroll **no implementado**. `Keyboard` iOS offset 8.
  - **`send`:** si no config/busy/vacío return; **syncBeforeAnswer** (con
    licencia, `syncShop`, silencioso); `POST /assistant/chat`, `X-LLM-Key`,
    `{provider, model, messages}` (todo el historial); respuesta `answer` o
    "No obtuve una respuesta. Intenta reformular."; error Alert "El asistente no
    respondió" + revierte historial (`setMessages(history)`).
- **Seguridad UX:** sin escrituras; teléfonos/correos enmascarados (backend);
  clave solo `X-LLM-Key` + SecureStore; `signOut` la borra. **Sin render de
  markdown**; sin fuentes/`toolsUsed` visibles (se devuelven pero no se muestran).
- **`scan` (IA de foto)** usa la **misma** config; ver §6.1/§6.2; onboarding
  vende "Detección con foto" como premium. **`assistantScan` timeout 90 s.**

### 11.3 Modal selector de modelo

- `Modal` transparent fade; backdrop `rgba(16,24,40,0.45)`; hoja inferior;
  título `Modelo · {proveedor}`; hint visión; lista `MODEL_OPTIONS` + `fetchedModels`
  + **"Otro modelo…"**; `Check` seleccionado; badge "visión · puede leer fotos";
  cierre backdrop/`onRequestClose`. `maxHeight 78%`. Curated `MODEL_OPTIONS`
  por proveedor (OpenAI gpt-4.1-mini/4.1/4o-mini visión; OpenRouter…; Groq
  llama-3.3-70b/3.1-8b; DeepSeek; Mistral + pixtral; Together…).

### 11.4 Publicaciones de RRSS — `/posts` (`app/posts/index.tsx`) y `/posts/edit` (`app/posts/edit.tsx`)

- **Acceso:** ítem "Publicaciones" en el menú (sección Redes sociales), ruta apilada `/posts`; edición en modal `/posts/edit` (`?id=` para editar).
- **Lista:** `SectionTitle` "Publicaciones"; botón **"Nueva publicación"**; tarjetas ordenadas por `orderedPosts` (fecha, posición manual, creación, id) con miniatura desde la imagen base64 (o placeholder), badge de fecha, badge "Análisis IA" si existe `post.ai`, texto (máx. 3 líneas) y acciones **Subir** / **Bajar** (habilitadas solo si hay otra publicación del mismo día en esa dirección) y **Editar**. Estado vacío con CTA "Crear primera publicación". Error al mover → Alert.
- **Editar:**
  - **Imagen:** preview o placeholder; **"Tomar foto"** / **"Elegir imagen"** capturan y comprimen a JPEG 1024 px (~0.6) como data URL base64 sin usar la tabla `photos`; **"Quitar imagen"**. La imagen se guarda en `post.image` dentro del documento `Shop`. Al subir una imagen se lanza automáticamente `runAnalysis` con esa imagen (se limpia el análisis anterior) para sugerir el texto y las mejoras; mientras analiza, los botones de imagen quedan deshabilitados.
  - **Texto** multiline (`maxLength 2200`) y **`DateField`** "Fecha de publicación".
  - **Análisis con IA:** botón **"Analizar con IA"**; requiere conexión, licencia activa y API key configurada en Asistente (`assistantPostReview`, timeout 90 s). Analiza la imagen, el texto y la fecha para proponer texto y mejoras para RRSS según la imagen; también funciona solo con imagen. Alertas: "Sin conexión"; "Requiere licencia" → **"Ver licencia"** (`/more`); "Falta configurar la IA" → **"Ir a Asistente"** (`/assistant`). Resultado con badge de confianza, resumen, texto sugerido, mejoras recomendadas, hashtags, comentario de imagen, fecha recomendada, orden/momento y advertencias; acciones **"Aplicar sugerencias"** (aplica texto sugerido + hashtags y fecha recomendada si existe) y **"Descartar análisis"**.
  - **Guardar publicación** (`post.save`, cierra el modal) y **Eliminar publicación** con confirmación (`post.remove`). Errores → Alert. El servidor no persiste la imagen ni el resultado del análisis; las sugerencias aplicadas/guardadas quedan en `post.ai`.

---

## 12. Estados transversales relevantes para UI/UX

### 12.1 Carga
`ActivityIndicator`; textos "Cargando…", `EmptyState` "Cargando X… Un momento.";
root "Preparando tu tienda…"; `Cargando…` teléfono; botones `loading` con spinner.

### 12.2 Vacío
`EmptyState` con acción; textos específicos por pantalla (§4–§11). **Sin
onboarding contextual inline** salvo los `EmptyState`.

### 12.3 Error
`Alert.alert`; `EmptyState` de error en Resumen; `Pedido no encontrado`;
`Falta tu teléfono`; `Función con licencia`; offline banner; `ApiError`
mensajes; no hay `error boundary` React; no hay pantalla 404.

### 12.4 Offline / local-first
- **SQLite local** `controlia.db` tabla `shop` (documento JSON por owner,
  `version`, `seeded`), `commands` (cola idempotente), `photos`. Dominio
  `applyCommand` **en dispositivo**; comandos pendientes suben en `syncShop`.
- **Lectura offline:** snapshot local + **caché TanStack persistente** (1 semana)
  + `networkMode offlineFirst`. Resumen `OfflineBanner`. `getShop` siembra desde
  API una vez.
- **Escritura offline:** local-first para todo **excepto `supplier.*`** (cloud) y
  **fotos sync** y **asistente** y **entitlement** y **verificación WhatsApp** y
  **crear usuario** (red). `money`… sin cola de reintento UI; sync reintenta.
- **Sin licencia:** app 100% local ("Solo en este teléfono"); **sync + IA +
  fotos al servidor** bloqueados; **"sin sincronización paga los datos viven en
  un solo teléfono"** (docs/LOCAL_FIRST.md).
- **Sync:** `useAutoSync` + "Sincronizar ahora"; fallos silenciosos/Alert;
  `failed[]`. Pull-to-refresh independiente (cache local) solo Resumen.

### 12.5 Permisos y seguridad UX
Cámara/galería (expo-image-picker; `microphonePermission:false`); ubicación
foreground (`expo-location`, reverse geocode); permiso denegado → Alert con
guía a ajustes; sesión `SecureStore`; `shop_owner`; `needsPhoneVerification`;
captcha; sin `AppState` privacidad; sin biometría.

### 12.6 Convenciones de formato
`money` CLP; `formatDate` `dd MMM yyyy` es-CL (`Sin fecha`); `formatDateTime`;
`formatDateKey` `AAAA-MM-DD` + "vie 5 dic 2026"; `today()` dominio; `padStart
(2,'0')`; `#NNNN` pedido; `SKU`; `variantLabel`.

### 12.7 Otros
`Alert` nativo; modales `slide_from_bottom`; `slide_from_right`; back con
etiqueta padre; `KeyboardAvoidingView`; `SafeAreaView`; **sin `Drawer`, sin
header nativo, sin `BackHandler`, sin gestos custom, sin reanimated en UI de
vistas** (dependencia presente); sin skeleton; sin dark mode.

---

## 13. Modelo de datos de dominio mostrado (contexto UX)

De `packages/domain` (tipos): `Shop { settings, categories, suppliers, stores,
clients, variants, orders, supplies, movements, priceChanges, operations }`.
- `Client { id, name, phone, email?, address?, taxId?, notes }`.
- `Category { id, name, attributes[], active }`.
- `Supplier { …, active, lat?, lng?, accuracy?, leadTimeDays?, paymentTerms,
  taxId, website, notes }`. **RUT** label en UI.
- `Store { …, isDefault, active, hours, commune, city, lat?, lng? }`.
- `Variant { id, name, categoryId?, supplierId?, attributes[], sku?, barcode?,
  unit, price, purchasePrice?, profitPercent?, priceMode, stock, minStock?,
  active? }`. **No `photo`.**
- `Order { number, status: pending|delivered|cancelled, lines[{…reserved,
  delivered}], total, notes, paymentMode, method, dueDate, paidAt?,
  paymentMethod?, paymentReference?, dueHistory[], deliveries[], refunds[],
  cancelledAt? }`.
- `Supply { orderId, variantId, supplierId?, quantity, received, eta, unitCost?,
  cancelled? }`.
- `PriceMode markup|margin`, `Rounding none|100|500|990`.
- **Semántica** (`applyCommand`, `reserved`, `missing`, `outstanding`, `returned`,
  `refunded`, `salePrice`, `today`…) en paquete compartido → UI deriva badges;
  dominio valida y lanza `BusinessError` (mostrado crudo). Comandos idempotentes
  `id` (`Crypto.randomUUID()`).
- `format`: `money`, `formatDate`, `formatDateTime`.
- **CLP, `America/Santiago`, currency `CLP`.**

---

## 14. Observaciones y oportunidades UI/UX (síntesis)

1. **Estados de pedido inconsistentes:** `Pendiente` (Resumen) vs
   `Listo para entregar`/`Faltan N` (Pedidos/detalle); pedido `pending` sin
   label propio en detalle; `cancelled/delivered` crudos en Resumen.
2. **Pago:** alerta nativa 3 opciones; **sin referencia**; **sin pagos
   parciales**; `paymentReference` nunca se edita; `dueHistory` no se muestra;
   `Vencido` solo en lista, no en detalle.
3. **Devolución financiera sin confirmación** extra y sin acotar en UI; motivo
   requerido; restock switch sin label.
4. **Entrega sin máximo** en UI; depende de dominio; sin "Entregar todo"; sin
   stepper.
5. **Nuevo pedido:** sin búsqueda cliente/producto; chips infinitos; stepper
   sin límite; permite sobreventa; sin borrador; sin descuento; total simple.
6. **Producto:** sin proveedor UI; sin activar/desactivar; sin archivar/borrar;
   sin foto en card; sin foto borrable; sin multi-variante generador; sin
   historial stock en UI; historial precios 8; redondeo no restaurado.
7. **Precios masivos:** sin confirmación; selección + filtro interacción; sin
   "deshacer"; preview cliente; historial separado.
8. **Proveedores:** cloud-required offline silencioso vía Alert; sin búsqueda;
   sin filtro activos; archivados listados; sin reactivar; sin mapa embebido;
   sin foto borrable; sin validación RUT/contacto; `accuracy`.
9. **Categorías:** CSV atributos; sin reordenar; sin reactivar; contador no
   excluye inactivos.
10. **Clientes:** sin historial en lista; saldo no resta reembolsos; sin
    vencido; sin duplicados; sin borrar; `Guardar y crear otro`.
11. **Encargos:** sin crear desde lista; sin filtros; cancelados listados; ETA
    opcional; unitCost sin efecto visible.
12. **Más:** info técnica API/Supabase; no hay ajustes (tema/idioma); no hay
    ayuda/legal; no hay lista usuarios; no hay cerrar sesión confirmación.
13. **Auth:** sin "olvidé contraseña"; `/password` requiere WhatsApp; sin editar
    teléfono; sin editar email; **sin teléfono → bloqueado**; mínimos 8/12
    inconsistentes; `controlia` vs `Controlia`; sin autocomplete OTP; sin
    auto-submit; sin mostrar contraseña; sin resend email cooldown claro.
14. **Onboarding premium:** features vendidas (Agentes, IA, Detección con foto)
    no implementadas como tales (IA solo con key+licencia; agentes = 1
    colaborador sin roles; detección = IA+licencia); **más pasos 5–7 sin
    input**.
15. **Asistente:** sin markdown; sin auto-scroll; sin persistencia; sin
    `toolsUsed`; sin streaming; sin feedback; sin límite historial UI; no se
    muestra consumo `usage`; gate licencia tras setup; `editing` bloquea chat.
16. **Feedback:** todo `Alert` nativo; sin toast; sin inline; sin undo; sin
    `accessibilityLiveRegion`.
17. **Accesibilidad:** buenos `minHeight 48`, roles, labels selectos; faltan
    `accessibilityState`, hints, labels iconos, `screenReader` ajustes, dark
    mode, fuentes; `red` badge no usado; errores no asociados a campo.
18. **Consistencia:** `Crear pedido`/`Nuevo pedido`; `Crear tienda`/`Nueva
    tienda`; `Crear categoría`; `Crear proveedor`/`Nuevo proveedor`; `Crear
    cliente`/`Nuevo cliente`; `Crear pedido` triple; strings duplicadas;
    `Cargando…`; `Volver` vs `Más` vs `Pedidos`.
19. **Offline:** mensajes claros pero sync manual; proveedores no offline;
    `OfflineBanner` solo Resumen; `API_URL` visible.
20. **Arquitectura:** `headerShown false`, safe areas, keyboard; portrait; sin
    tablet específico (`supportsTablet`); no dark; español fijo.

---

## 15. Apéndice: rutas exactas y archivos

```
apps/mobile/src/app/
  _layout.tsx                 # Gate, CaptchaProvider, AuthProvider, tabs + stack, splash
  login.tsx                   # /login
  onboarding.tsx              # /onboarding (7 pasos + pendingEmail)
  verify.tsx                  # /verify
  password.tsx                # /password
  (tabs)/
    _layout.tsx               # barra 5 tabs + useAutoSync
    index.tsx                 # Resumen /
    orders.tsx                # Pedidos /orders
    products.tsx              # Productos /products (Catálogo|Precios)
    suppliers.tsx             # Proveedores /suppliers
    more.tsx                  # Más /more
  order/
    new.tsx                   # /order/new modal
    [id].tsx                  # /order/[id]
    deliver.tsx               # /order/deliver modal
    refund.tsx                # /order/refund modal
    reschedule.tsx            # /order/reschedule modal
  product/edit.tsx            # /product/edit modal (?id=)
  supplier/edit.tsx           # /supplier/edit modal (?id=)
  store/index.tsx             # /store
  store/edit.tsx              # /store/edit modal (?id=)
  category/index.tsx          # /category
  category/edit.tsx           # /category/edit modal (?id=)
  client/index.tsx            # /client
  client/edit.tsx             # /client/edit modal (?id=)
  supply/index.tsx            # /supply
  supply/new.tsx              # /supply/new modal (orderId,variantId)
  supply/receive.tsx          # /supply/receive modal (id)
  user/index.tsx              # /user
  assistant/index.tsx         # /assistant (chat + AssistantSetup + model Modal)
  posts/index.tsx             # /posts (lista de publicaciones)
  posts/edit.tsx              # /posts/edit modal (?id=)
apps/mobile/src/components/
  ui.tsx                      # Card, SectionTitle, Button, Field, Badge, Metric,
                              # EmptyState, Chip, Segmented, OfflineBanner
  DateField.tsx               # DateField + modal calendario + helpers
  turnstile.tsx               # CaptchaProvider + Turnstile WebView modal
apps/mobile/src/theme.ts      # colores, spacing, radius, shadow
apps/mobile/src/lib/
  api.ts, auth.tsx, local-shop.ts, sync.ts, onboarding.ts, scan.ts,
  assistant.ts, maps.ts, format.ts, query.ts, supabase.ts, ...
packages/domain/src/index.ts  # tipos + applyCommand + reglas + salePrice…
```

---

## 16. Verificación de la lectura

- Se enumeraron **todos** los `*.tsx` bajo `apps/mobile/src/app` (27 pantallas:
  4 raíz + 5 tabs + 18 apiladas; 18 = assistant 1 + category 2 + client 2 +
  order 5 + product 1 + store 2 + supplier 1 + supply 3 + user 1; más los
  layouts `_layout.tsx` de raíz y `(tabs)`) y subvistas internas
  (`PremiumSlide`, `AssistantSetup`, `OrderCard`, `PricingPanel`, `Stat`,
  `SummaryRow`, estados condicionales `pendingEmail`/`missing`/`editing`/
  `pickerOpen`/`customModel`, modal Turnstile, modal `DateField`, modal modelo).
- **No se ejecutó la app**; descripción estática de código. Copys citados del
  fuente. `apps/api` (backend) no se describe aquí salvo efectos en UI.
- El árbol de trabajo tenía cambios no commiteados por el usuario; **no se
  modificó código de app**, solo se crea este documento.
