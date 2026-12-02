import test from 'node:test';
import assert from 'node:assert/strict';
import { EmailAvailabilityService } from '../dist/users/email-availability.service.js';
import { EmailAvailabilityController } from '../dist/users/email-availability.controller.js';

function service() {
  const config = {
    getOrThrow: (key) =>
      key === 'SUPABASE_URL' ? 'https://proj.supabase.co/' : 'secret-key',
  };
  return new EmailAvailabilityService(config);
}

function fakeFetch(users, capture = {}) {
  return async (url, init) => {
    capture.url = url;
    capture.init = init;
    return { ok: true, json: async () => ({ users }) };
  };
}

test('detecta un correo registrado y consulta el filtro', async () => {
  const capture = {};
  const found = await service().exists(
    '  Persona@Correo.cl ',
    fakeFetch([{ email: 'persona@correo.cl' }], capture),
  );
  assert.equal(found, true);
  assert.match(capture.url, /^https:\/\/proj\.supabase\.co\/auth\/v1\/admin\/users\?filter=/);
  assert.match(capture.url, /persona%40correo\.cl/);
  assert.equal(capture.init.headers.apikey, 'secret-key');
});

test('ignora coincidencias parciales del filtro', async () => {
  const found = await service().exists(
    'ana@correo.cl',
    fakeFetch([
      { email: 'ana@correo.cl.otro' },
      { email: 'mariana@correo.cl' },
    ]),
  );
  assert.equal(found, false);
});

test('responde false cuando no hay usuarios', async () => {
  assert.equal(await service().exists('nadie@correo.cl', fakeFetch([])), false);
});

test('falla con 503 si Supabase no responde', async () => {
  const failing = async () => {
    throw new Error('network');
  };
  await assert.rejects(
    () => service().exists('persona@correo.cl', failing),
    (error) => error.getStatus?.() === 503,
  );
});

test('limita las consultas por IP', async () => {
  const controller = new EmailAvailabilityController({
    exists: async () => false,
  });
  const request = { ip: '1.2.3.4' };
  for (let i = 0; i < 20; i += 1) {
    assert.deepEqual(await controller.check({ email: 'a@b.cl' }, request), {
      exists: false,
    });
  }
  await assert.rejects(
    () => controller.check({ email: 'a@b.cl' }, request),
    (error) => error.getStatus?.() === 429,
  );
  // Otra IP no queda afectada por el límite.
  assert.deepEqual(await controller.check({ email: 'a@b.cl' }, { ip: '5.6.7.8' }), {
    exists: false,
  });
});
