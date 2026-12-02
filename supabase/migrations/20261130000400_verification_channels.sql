-- Generaliza los códigos de verificación para soportar correo y WhatsApp.
-- Renombra la tabla y la columna `phone` → `destination`, y agrega `channel`.
alter table public.phone_verifications rename to verifications;

alter table public.verifications rename column phone to destination;

alter table public.verifications
  add column channel text not null default 'whatsapp';

alter index public.phone_verifications_owner_created_idx
  rename to verifications_owner_created_idx;

create index verifications_owner_channel_created_idx
  on public.verifications (owner, channel, created_at desc);

comment on table public.verifications is
  'Short-lived verification codes per user and channel (email or whatsapp). Only the HMAC hash is stored.';
