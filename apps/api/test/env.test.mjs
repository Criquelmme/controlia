import test from 'node:test';
import assert from 'node:assert/strict';
import { validateEnv } from '../dist/config/env.js';

const baseEnv = {
  SUPABASE_URL: 'https://proyecto.supabase.co',
  SUPABASE_PUBLISHABLE_KEY: 'publishable',
  SUPABASE_SECRET_KEY: 'secret',
  VERIFICATION_SECRET: '0123456789abcdef0123456789abcdef',
};

test('KAPSO_API_URL vacío usa la URL por defecto', () => {
  const env = validateEnv({ ...baseEnv, KAPSO_API_URL: '' });

  assert.equal(env.KAPSO_API_URL, 'https://api.kapso.ai/meta/whatsapp/v24.0');
});

test('KAPSO_API_URL con espacios también usa la URL por defecto', () => {
  const env = validateEnv({ ...baseEnv, KAPSO_API_URL: '   ' });

  assert.equal(env.KAPSO_API_URL, 'https://api.kapso.ai/meta/whatsapp/v24.0');
});

test('KAPSO_API_URL inválida sigue siendo un error de configuración', () => {
  assert.throws(
    () => validateEnv({ ...baseEnv, KAPSO_API_URL: 'no-es-una-url' }),
    /Configuración inválida: KAPSO_API_URL/,
  );
});
