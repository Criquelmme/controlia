import test from 'node:test';
import assert from 'node:assert/strict';
import {
  maskPhone,
  resolveRegisteredPhone,
} from '../dist/verification/registered-phone.js';

test('usa el teléfono del onboarding', () => {
  assert.equal(
    resolveRegisteredPhone({ onboarding: { phone: '+56 9 8889 4588' } }),
    '56988894588',
  );
});

test('prefiere el onboarding sobre el teléfono verificado', () => {
  assert.equal(
    resolveRegisteredPhone({
      onboarding: { phone: '+56911112222' },
      phone: '56933334444',
    }),
    '56911112222',
  );
});

test('cae al teléfono verificado si no hay onboarding', () => {
  assert.equal(resolveRegisteredPhone({ phone: '56933334444' }), '56933334444');
});

test('ignora números inválidos o metadata vacía', () => {
  assert.equal(resolveRegisteredPhone(null), null);
  assert.equal(resolveRegisteredPhone({}), null);
  assert.equal(resolveRegisteredPhone({ onboarding: { phone: '123' } }), null);
  assert.equal(
    resolveRegisteredPhone({ onboarding: { phone: '+1234567890123456' } }),
    null,
  );
});

test('maskPhone oculta todo salvo los últimos 4 dígitos', () => {
  assert.equal(maskPhone('56988894588'), '••• 4588');
  assert.equal(maskPhone('12'), '12');
});
