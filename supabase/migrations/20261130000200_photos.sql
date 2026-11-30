-- Fotos de productos/proveedores sincronizadas al servidor (solo con licencia activa).
-- Se guarda el contenido en base64. Escritura solo por la API (service_role).
create table public.photos (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('product', 'supplier')),
  entity_id text,
  local_id text,
  base64 text,
  mime text not null default 'image/jpeg',
  local_uri text,
  created_at timestamptz not null default now(),
  synced_at timestamptz not null default now()
);

create unique index photos_owner_local_id on public.photos (owner, local_id);
create index photos_owner_created on public.photos (owner, created_at desc);
create index photos_owner_kind on public.photos (owner, kind);

alter table public.photos enable row level security;
alter table public.photos force row level security;

revoke all on public.photos from public, anon, authenticated;
grant select, insert, update, delete on public.photos to service_role;

comment on table public.photos is 'Product/supplier photos (base64) synced by licensed users. Written by API only.';
