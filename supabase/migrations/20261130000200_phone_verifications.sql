-- Códigos de verificación de teléfono. Solo se guarda el hash HMAC-SHA256.
create table public.phone_verifications (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references auth.users(id) on delete cascade,
  phone text not null,
  code_hash text not null,
  expires_at timestamptz not null,
  attempts integer not null default 0,
  verified_at timestamptz,
  created_at timestamptz not null default now()
);

create index phone_verifications_owner_created_idx
  on public.phone_verifications (owner, created_at desc);

alter table public.phone_verifications enable row level security;
alter table public.phone_verifications force row level security;

revoke all on public.phone_verifications from public, anon, authenticated;
grant select, insert, update, delete on public.phone_verifications to service_role;

comment on table public.phone_verifications is 'Short-lived WhatsApp verification codes per user. Only the HMAC hash is stored.';
