-- Adds the generic catalog, suppliers, stores and price history to existing
-- shop documents. The application also normalizes documents on read, so this
-- migration is a safety net for the database shape and version.
update public.shops
set
  data = jsonb_build_object(
    'schemaVersion', 2,
    'settings', coalesce(
      data -> 'settings',
      '{"businessName":"Mi tienda","taxId":"","phone":"","email":"","address":"","currency":"CLP","timezone":"America/Santiago"}'::jsonb
    ),
    'categories', coalesce(data -> 'categories', '[]'::jsonb),
    'suppliers', coalesce(data -> 'suppliers', '[]'::jsonb),
    'stores', coalesce(data -> 'stores', '[]'::jsonb),
    'priceChanges', coalesce(data -> 'priceChanges', '[]'::jsonb)
  ) || data,
  version = version + 1;

alter table public.shops drop constraint shop_data_shape;

alter table public.shops
add constraint shop_data_shape check (
  jsonb_typeof(data) = 'object'
  and data ?& array[
    'schemaVersion',
    'settings',
    'categories',
    'suppliers',
    'stores',
    'clients',
    'variants',
    'orders',
    'supplies',
    'movements',
    'priceChanges',
    'operations'
  ]
  and jsonb_typeof(data -> 'schemaVersion') = 'number'
  and jsonb_typeof(data -> 'settings') = 'object'
  and jsonb_typeof(data -> 'categories') = 'array'
  and jsonb_typeof(data -> 'suppliers') = 'array'
  and jsonb_typeof(data -> 'stores') = 'array'
  and jsonb_typeof(data -> 'clients') = 'array'
  and jsonb_typeof(data -> 'variants') = 'array'
  and jsonb_typeof(data -> 'orders') = 'array'
  and jsonb_typeof(data -> 'supplies') = 'array'
  and jsonb_typeof(data -> 'movements') = 'array'
  and jsonb_typeof(data -> 'priceChanges') = 'array'
  and jsonb_typeof(data -> 'operations') = 'array'
);

comment on column public.shops.data is
  'Shop JSON: settings, categories, suppliers, stores, clients, variants, orders, supplies, movements, price changes and idempotency operations.';
