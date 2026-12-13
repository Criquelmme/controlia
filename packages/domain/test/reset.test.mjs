import test from 'node:test';
import assert from 'node:assert/strict';
import { RESET_CONFIRM_WORD, isResetConfirmed } from '../src/index.ts';

test('la palabra de confirmación es REINICIAR', () => {
  assert.equal(RESET_CONFIRM_WORD, 'REINICIAR');
});

test('acepta la palabra exacta', () => {
  assert.equal(isResetConfirmed('REINICIAR'), true);
});

test('ignora mayúsculas y minúsculas', () => {
  assert.equal(isResetConfirmed('reiniciar'), true);
  assert.equal(isResetConfirmed('Reiniciar'), true);
  assert.equal(isResetConfirmed('reInIcIaR'), true);
});

test('ignora espacios alrededor', () => {
  assert.equal(isResetConfirmed('  REINICIAR  '), true);
  assert.equal(isResetConfirmed('\nreiniciar\t'), true);
});

test('rechaza texto vacío o solo espacios', () => {
  assert.equal(isResetConfirmed(''), false);
  assert.equal(isResetConfirmed('   '), false);
});

test('rechaza palabras incompletas o con texto extra', () => {
  assert.equal(isResetConfirmed('REINICIA'), false);
  assert.equal(isResetConfirmed('REINICIARR'), false);
  assert.equal(isResetConfirmed('reiniciar todo'), false);
  assert.equal(isResetConfirmed('borrar'), false);
});

test('rechaza variantes con tildes o símbolos', () => {
  assert.equal(isResetConfirmed('REINICIÁR'), false);
  assert.equal(isResetConfirmed('REINICIAR!'), false);
  assert.equal(isResetConfirmed('REINICIAR 2'), false);
});
