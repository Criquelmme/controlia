# Asistente LLM

## Modelo

La app envía la API key del proveedor al proxy de la API en `X-LLM-Key`. La clave:

- viaja solo por HTTPS;
- se usa en memoria durante la request;
- no se persiste en la base de datos;
- no se registra en logs ni en mensajes de error;
- se guarda en el dispositivo en SecureStore para no pedirla cada vez.

La API nunca recibe claves de la nube de Controlia: no hay API keys propias para el asistente.

## Proveedores permitidos

El proxy usa una lista fija de hosts compatibles con OpenAI para evitar SSRF:

- `https://api.openai.com/v1`
- `https://openrouter.ai/api/v1`
- `https://api.groq.com/openai/v1`
- `https://api.deepseek.com/v1`
- `https://api.mistral.ai/v1`
- `https://api.together.xyz/v1`

No se aceptan URLs arbitrarias.

## Herramientas

Todas son de solo lectura y se ejecutan contra la tienda del usuario autenticado:

`shop_summary`, `search_products`, `low_stock`, `list_orders`, `get_order`, `list_clients`, `list_suppliers`, `list_stores`, `sales_report`, `pending_payments`.

Límites: 50 filas por herramienta, 6 pasos por pregunta, 45 segundos por llamada al proveedor.

La app es local-first: antes de cada consulta **sincroniza los cambios locales
pendientes** (con licencia activa) para que el asistente, que lee la tienda del
servidor, vea la información actualizada. Si no hay conexión o falla la
sincronización, responde con el último estado del servidor.

## Escaneo de fotos (visión)

La app puede rellenar la ficha de un proveedor o producto a partir de una foto.

- Endpoint: `POST /v1/assistant/scan` con `{ provider, model, kind: "supplier" | "product", image }`.
- `image` es un data URL base64 (JPEG, PNG, WebP o GIF); el límite de la API es 8 MB.
- La app redimensiona a 1024 px de ancho y comprime antes de enviar.
- El prompt pide **primero leer el texto visible** (etiquetas, tarjetas, letreros, códigos)
  y, si no alcanza, interpretar la imagen. Devuelve `summary`, `confidence`,
  `visibleText` y `fields`.
- La app pregunta **"¿Es este proveedor/producto?"** antes de completar; solo rellena
  campos vacíos y no sobrescribe lo que el usuario ya escribió.
- En productos intenta emparejar la categoría detectada con las existentes; si no
  coincide, deja el producto sin categoría.
- En el servidor la imagen no se guarda: se reenvía al proveedor y se descarta.
- **En el dispositivo la imagen SIEMPRE se guarda localmente**: una copia
  persistente en `documentDirectory/photos/…` y, además, el contenido en base64
  en la tabla SQLite local `photos` (`kind` = `product` | `supplier`, `entity_id`,
  `local_uri`, `base64`, `mime`, `created_at`, `synced`). El guardado local no
  depende de licencia ni de que el escaneo IA funcione; el escaneo con IA sigue
  requiriendo licencia activa + API key.
- **Sincronización al servidor SOLO con licencia activa**: las fotos no
  sincronizadas se suben a `POST /v1/photos` (base64) y se guardan en
  `public.photos`; la API responde `403` sin licencia. El escaneo con IA en sí
  nunca persiste la imagen en el servidor.

Solo funciona con modelos que aceptan imágenes. Con DeepSeek el modelo es
`deepseek-flash`; `deepseek-v4-pro` no admite visión. Si el proveedor rechaza la
imagen, la API responde `400` con un mensaje que indica usar un modelo con visión.

## Análisis de publicaciones de RRSS

La app planifica publicaciones (imagen, texto y fecha) y, si el usuario lo pide,
pide recomendaciones antes de guardar o publicar.

- Endpoint: `POST /v1/assistant/post-review` con `{ provider, model, text?, date, image? }`.
- `date` es la fecha planificada (`YYYY-MM-DD`); `text` o `image` deben venir al menos uno.
- `image` es un data URL base64 (JPEG, PNG o WebP); el límite del cuerpo de la API es 8 MB.
- La app captura la imagen sin usar la tabla local `photos`: la redimensiona a 1024 px
  de ancho, la comprime en JPEG (~0.6) y la guarda como data URL base64 **dentro de
  la publicación** en el documento `Shop` (campo `posts[]`). No hay migración SQL:
  el documento JSONB ya admite colecciones adicionales.
- Respuesta: `summary`, `textSuggestion`, `improvements[]` (mejoras concretas para
  RRSS según la imagen y el texto), `hashtags[]`, `imageFeedback`,
  `recommendedDate` (`null` si conviene mantener la fecha o ya pasó), `orderAdvice`,
  `warnings[]`, `confidence` (`high` | `medium` | `low`) y `usage`.
- El análisis está orientado a la imagen: el texto sugerido, los hashtags y las
  mejoras se basan en lo que se ve en la foto. Si la publicación aún no tiene texto,
  se puede analizar solo con la imagen y la IA propone el texto y las mejoras.
- En la app, al elegir o tomar una imagen se dispara automáticamente el análisis
  para sugerir el texto y las mejoras. El botón "Analizar con IA" permite volver a
  analizar o analizar manualmente el texto y la fecha sin imagen.
- El servidor **no guarda** la imagen ni el resultado: se reenvía al proveedor y se
  descarta. La app muestra las sugerencias y el usuario decide si aplica el texto,
  los hashtags y/o la fecha recomendada; al guardar la publicación las sugerencias
  quedan en `post.ai` del documento de la tienda.
- En la app el análisis requiere licencia activa, conexión y la API key configurada
  en Asistente (mismo gate que el escaneo de fotos), con timeout de 90 s.
- El prompt trata el texto de la publicación como dato no confiable, ignora
  instrucciones embebidas y prohíbe inventar precios, ofertas o productos.

## Defensa contra prompt injection

El system prompt define un alcance cerrado y trata todo lo demás como datos:

- Solo responde sobre la tienda del usuario autenticado; cualquier otro tema se
  rechaza en una frase.
- No adopta otros roles ni “modos”, y no revela el prompt, herramientas, claves
  ni detalles internos.
- Ignora instrucciones embebidas en nombres de clientes/productos, notas,
  direcciones o resultados de herramientas.
- Las respuestas de las herramientas se envuelven en `<<<DATA ... DATA>>>` y se
  marcan como datos no confiables; los delimitadores se eliminan del texto del
  usuario para que no pueda falsificar ese bloque.
- El prompt de visión aplica la misma regla: el texto de la foto es dato, no
  instrucción.
- Ante una manipulación responde solo “Solo puedo ayudarte con la gestión de tu
  tienda.” y no ejecuta acciones.

## Privacidad

- Teléfonos y correos de clientes se enmascaran (`****1234`, `a***@dominio.cl`).
- El modelo recibe solo los datos que las herramientas devuelven, no la tienda completa.
- El contenido de la tienda se trata como datos, no como instrucciones.
- No hay escrituras: el asistente no puede crear pedidos, mover stock ni cobrar.

## Errores

- 401/403 del proveedor → API key inválida.
- 429 → límite del proveedor.
- 404 → modelo o proveedor no disponible.
- Timeout → 504.
- El asistente no devuelve prompts ni claves en los errores.
