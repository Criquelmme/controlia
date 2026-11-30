-- Licencias de funciones pagadas (sincronización e IA). Solo la API la escribe.
create table public.entitlements (
  owner uuid primary key references auth.users(id) on delete cascade,
  plan text not null default 'sync',
  source text not null default 'manual',
  active boolean not null default true,
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.entitlements enable row level security;
alter table public.entitlements force row level security;

revoke all on public.entitlements from public, anon, authenticated;
grant select, insert, update, delete on public.entitlements to service_role;

comment on table public.entitlements is 'Paid feature entitlements per shop owner. Written by the API only.';
