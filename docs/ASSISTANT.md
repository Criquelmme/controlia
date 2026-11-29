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
