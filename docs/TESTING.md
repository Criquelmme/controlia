# Pruebas

## Automáticas

```bash
npm test
npm run typecheck
npm run build
```

- `npm test` ejecuta el dominio, las pruebas de Postgres/RLS con PGlite y los e2e de la API.
- `npm run typecheck` cubre `@controlia/domain`, la API y la app.
- `npm run build` compila dominio y API.

## Bundle móvil

```bash
cd apps/mobile
npx expo export --platform android
```

Esto valida que Metro resuelva todas las rutas, el paquete de dominio y los módulos nativos.

## Pruebas manuales recomendadas

1. Login con un usuario real de Supabase.
2. Crear categoría con atributos y un producto de esa categoría.
3. Aplicar precios masivos con redondeo y verificar el historial.
4. Crear proveedor con GPS y abrir Maps.
5. Crear tienda, marcarla principal y verificar la distancia del proveedor.
6. Crear cliente y pedido; entregar parcialmente y registrar pago.
7. Activar modo avión: la app debe mostrar el último snapshot y bloquear escrituras.
8. Asistente: probar conexión con una API key real y preguntar por stock/ventas.

## Seguridad en pruebas

- No uses datos reales de clientes en entornos de prueba.
- No subas `.env`, claves de proveedores ni capturas con tokens.
- El asistente se prueba con una clave limitada y de bajo presupuesto.
