# Supabase

> Estado del proyecto remoto, migraciones aplicadas y pasos para levantar todo:
> [`SETUP.md`](SETUP.md).

## Proyecto

1. Crea un proyecto nuevo en Supabase.
2. Desactiva el registro público en Authentication.
3. Crea el usuario propietario desde el Dashboard (correo y contraseña).
4. Copia `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` y `SUPABASE_SECRET_KEY` a `apps/api/.env`.
5. Copia la URL y la publishable key a `apps/mobile/.env`.

## Migraciones

Ejecuta en orden:

- `supabase/migrations/20261023000100_initial_shop.sql`
- `supabase/migrations/20261129000100_generic_catalog.sql`

La primera crea `public.shops`, el trigger de versión y RLS. La segunda rellena las colecciones nuevas (`settings`, `categories`, `suppliers`, `stores`, `priceChanges`) y actualiza el constraint.

Si usas la CLI:

```bash
supabase db push
```

## Acceso

- **App:** inicia sesión con correo/contraseña y obtiene un access token de Supabase. Lo envía como `Authorization: Bearer`.
- **API:** verifica el token con `auth.getUser(token)` y resuelve `shop_owner` desde `app_metadata`.
- **Colaboradores:** la API crea usuarios con `app_metadata.shop_owner`; solo el propietario puede hacerlo.
- **RLS:** un usuario autenticado solo puede leer su tienda; las escrituras pasan por la API con la secret key.

## Variables

API:

```
SUPABASE_URL=
SUPABASE_PUBLISHABLE_KEY=
SUPABASE_SECRET_KEY=
PORT=3001
SWAGGER_ENABLED=true
```

App (públicas):

```
EXPO_PUBLIC_SUPABASE_URL=
EXPO_PUBLIC_SUPABASE_ANON_KEY=
EXPO_PUBLIC_API_URL=http://127.0.0.1:3001/v1
```

Nunca pongas la `SUPABASE_SECRET_KEY` en la app ni en el repositorio.

## Retención y respaldo

Supabase administra respaldos del proyecto. El documento de tienda incluye historial de movimientos y precios; si crece demasiado, se puede archivar en una fase posterior.
