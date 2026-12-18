import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyCommand,
  CHANNEL_TYPES,
  emptyShop,
  normalizeShop,
} from '../src/index.ts';

const at = '2026-12-18T10:00:00.000Z';

function run(state, kind, payload = {}) {
  return applyCommand(state, { kind, payload, id: crypto.randomUUID() }, at);
}

test('conecta y desconecta canales (WhatsApp, RRSS y correo)', () => {
  let state = emptyShop();

  state = run(state, 'channel.connect', { type: 'whatsapp', handle: '+56912345678' });
  state = run(state, 'channel.connect', { type: 'instagram', handle: '@mitienda', displayName: 'Mi Tienda' });

  assert.equal(state.channels.length, 2);
  assert.equal(state.channels[0].type, 'whatsapp');
  assert.equal(state.channels[0].handle, '+56912345678');
  assert.equal(state.channels[1].displayName, 'Mi Tienda');

  // Reconectar el mismo tipo actualiza el handle en lugar de duplicar.
  state = run(state, 'channel.connect', { type: 'whatsapp', handle: '+56999999999' });
  assert.equal(state.channels.length, 2);
  assert.equal(state.channels.find((c) => c.type === 'whatsapp').handle, '+56999999999');

  // Desconectar quita solo el canal indicado.
  const instagram = state.channels.find((c) => c.type === 'instagram');
  state = run(state, 'channel.disconnect', { channelId: instagram.id });
  assert.equal(state.channels.length, 1);
  assert.equal(state.channels[0].type, 'whatsapp');
});

test('rechaza canales desconocidos y contactos vacíos', () => {
  const state = emptyShop();
  assert.throws(() => run(state, 'channel.connect', { type: 'tiktok', handle: '@x' }), /canal válido/);
  assert.throws(() => run(state, 'channel.connect', { type: 'email', handle: '' }), /Contacto del canal/);
});

test('normalizeShop agrega channels a documentos antiguos', () => {
  const legacy = { ...emptyShop() };
  delete legacy.channels;
  const normalized = normalizeShop(legacy);
  assert.deepEqual(normalized.channels, []);
  assert.equal(CHANNEL_TYPES.length, 5);
});
