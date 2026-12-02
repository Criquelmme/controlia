-- Ventana de intentos: 3 fallos en 30 segundos bloquean temporalmente.
alter table public.phone_verifications
  add column failed_attempts integer not null default 0,
  add column last_attempt_at timestamptz;
