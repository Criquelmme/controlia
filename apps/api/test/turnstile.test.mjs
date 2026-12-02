import test from 'node:test';
import assert from 'node:assert/strict';
import { verifyTurnstileToken } from '../dist/verification/turnstile.js';

function fakeFetch(reply) {
  const calls = [];
  const impl = async (url, init) => {
    calls.push({ url, init });
    return reply();
  };
  impl.calls = calls;
  return impl;
}

test('acepta un token válido', async () => {
  const fetchImpl = fakeFetch(async () => ({
    ok: true,
    json: async () => ({ success: true }),
  }));
  const result = await verifyTurnstileToken('secret', 'token', '1.2.3.4', fetchImpl);
  assert.deepEqual(result, { ok: true });

  const body = new URLSearchParams(fetchImpl.calls[0].init.body);
  assert.equal(body.get('secret'), 'secret');
  assert.equal(body.get('response'), 'token');
  assert.equal(body.get('remoteip'), '1.2.3.4');
});

test('rechaza un token inválido con el motivo de Cloudflare', async () => {
  const fetchImpl = fakeFetch(async () => ({
    ok: true,
    json: async () => ({ success: false, 'error-codes': ['invalid-input-response'] }),
  }));
  const result = await verifyTurnstileToken('secret', 'bad', undefined, fetchImpl);
  assert.equal(result.ok, false);
  assert.match(result.reason, /invalid-input-response/);
});

test('rechaza si Cloudflare responde con error HTTP', async () => {
  const fetchImpl = fakeFetch(async () => ({ ok: false, status: 503 }));
  const result = await verifyTurnstileToken('secret', 'token', undefined, fetchImpl);
  assert.deepEqual(result, { ok: false, reason: 'http_503' });
});
