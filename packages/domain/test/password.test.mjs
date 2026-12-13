import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PASSWORD_MIN_LENGTH,
  hasSpecialChar,
  isPasswordValid,
  passwordIssues,
} from '../src/index.ts';

test('la longitud mínima es 8', () => {
  assert.equal(PASSWORD_MIN_LENGTH, 8);
});

test('acepta 8 caracteres con un símbolo', () => {
  assert.equal(isPasswordValid('abcdefg!'), true);
  assert.deepEqual(passwordIssues('abcdefg!'), []);
});

test('rechaza 7 caracteres aunque tenga símbolo', () => {
  assert.equal(isPasswordValid('abcdef!'), false);
  assert.deepEqual(passwordIssues('abcdef!'), ['Mínimo 8 caracteres']);
});

test('rechaza 8 caracteres sin símbolo', () => {
  assert.equal(isPasswordValid('abcdefgh'), false);
  assert.deepEqual(passwordIssues('abcdefgh'), ['Al menos un carácter especial']);
});

test('devuelve los dos requisitos cuando no cumple ninguno', () => {
  assert.deepEqual(passwordIssues('abc'), [
    'Mínimo 8 caracteres',
    'Al menos un carácter especial',
  ]);
});

test('los espacios no cuentan como carácter especial ni como longitud', () => {
  assert.equal(hasSpecialChar('        '), false);
  assert.equal(isPasswordValid('        '), false);
});

test('las letras acentuadas y la ñ no son caracteres especiales', () => {
  assert.equal(hasSpecialChar('ñáéíóú'), false);
  assert.equal(isPasswordValid('contraseña'), false);
  assert.equal(isPasswordValid('contraseñ@'), true);
});

test('acepta símbolos de todo el rango utilizado', () => {
  for (const symbol of '!@#$%^&*()_+={}[];\':"\\|,.<>/?~`-') {
    assert.equal(hasSpecialChar(`abcdefg${symbol}`), true, `símbolo ${symbol}`);
  }
});

test('acepta contraseñas largas con símbolo', () => {
  assert.equal(isPasswordValid('unaClaveMuyLarga2026#Segura'), true);
});

test('una contraseña vacía reporta ambos requisitos', () => {
  assert.deepEqual(passwordIssues(''), [
    'Mínimo 8 caracteres',
    'Al menos un carácter especial',
  ]);
});
