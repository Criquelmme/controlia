import test from 'node:test';
import assert from 'node:assert/strict';
import { applyCommand, emptyShop, isCurrencyCode, CURRENCIES } from '../src/index.ts';

const at = '2026-12-14T10:00:00.000Z';

function setup() {
  let state = emptyShop();
  function run(kind, payload = {}, id = crypto.randomUUID()) {
    state = applyCommand(state, { kind, payload, id }, at);
    return state;
  }
  return { run, get state() { return state; } };
}

test('la moneda por defecto es CLP', () => {
  assert.equal(emptyShop().settings.currency, 'CLP');
});

test('settings.save cambia la moneda a una válida', () => {
  const x = setup();
  x.run('settings.save', { currency: 'MXN' });
  assert.equal(x.state.settings.currency, 'MXN');
});

test('settings.save rechaza una moneda inválida', () => {
  const x = setup();
  assert.throws(() => x.run('settings.save', { currency: 'EUR' }), /moneda válida/);
});

test('settings.save también actualiza el nombre del negocio', () => {
  const x = setup();
  x.run('settings.save', { businessName: 'Bazar Luna' });
  assert.equal(x.state.settings.businessName, 'Bazar Luna');
});

test('isCurrencyCode reconoce todas las monedas de la lista', () => {
  for (const { code } of CURRENCIES) {
    assert.equal(isCurrencyCode(code), true, code);
  }
  assert.equal(isCurrencyCode('CLP'), true);
  assert.equal(isCurrencyCode('BTC'), false);
  assert.equal(isCurrencyCode(123), false);
  assert.equal(isCurrencyCode(''), false);
});

test('settings.save es idempotente por id', () => {
  const x = setup();
  const id = 'settings-1';
  x.run('settings.save', { currency: 'USD' }, id);
  x.run('settings.save', { currency: 'CLP' }, id);
  assert.equal(x.state.settings.currency, 'USD');
});
