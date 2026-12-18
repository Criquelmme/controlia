import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyCommand,
  cashCategoryLabel,
  cashSummary,
  emptyShop,
  normalizeShop,
} from '../src/index.ts';

const at = '2026-12-14T10:00:00.000Z';

function setup() {
  let state = emptyShop();
  function run(kind, payload = {}, id = crypto.randomUUID()) {
    state = applyCommand(state, { kind, payload, id }, at);
    return state;
  }
  return { run, get state() { return state; } };
}

test('registra aporte y salidas, y calcula el saldo', () => {
  const x = setup();
  x.run('cash.move', { type: 'in', category: 'initial', amount: 20000, note: 'Para empezar a vender' });
  x.run('cash.move', { type: 'out', category: 'purchase', amount: 3500, note: 'Bolsas' });
  x.run('cash.move', { type: 'out', category: 'expense', amount: 1500, note: 'Movilización' });

  const summary = cashSummary(x.state);
  assert.equal(summary.income, 20000);
  assert.equal(summary.expense, 5000);
  assert.equal(summary.balance, 15000);
  assert.equal(summary.movements.length, 3);
  const expense = summary.movements.find((item) => item.category === 'expense');
  assert.equal(cashCategoryLabel(expense.category), 'Gasto del negocio');
});

test('permite saldo negativo', () => {
  const x = setup();
  x.run('cash.move', { type: 'out', category: 'purchase', amount: 8000, note: 'Insumos' });
  assert.equal(cashSummary(x.state).balance, -8000);
});

test('el ingreso puede omitir descripción, el egreso la exige', () => {
  const x = setup();
  x.run('cash.move', { type: 'in', category: 'initial', amount: 20000 });
  assert.equal(cashSummary(x.state).movements[0].note, '');

  const y = setup();
  assert.throws(
    () => y.run('cash.move', { type: 'out', category: 'purchase', amount: 1000, note: '   ' }),
    /Descripción/,
  );
});

test('valida monto, tipo y categoría', () => {
  const x = setup();
  assert.throws(
    () => x.run('cash.move', { type: 'in', category: 'other_in', amount: 0 }),
    /Monto/,
  );
  assert.throws(
    () => x.run('cash.move', { type: 'in', category: 'other_in', amount: -100 }),
    /Monto/,
  );
  assert.throws(
    () => x.run('cash.move', { type: 'in', category: 'other_in', amount: 10.5 }),
    /Monto/,
  );
  assert.throws(
    () => x.run('cash.move', { type: 'otro', category: 'other_in', amount: 100 }),
    /entrada o salida/,
  );
  assert.throws(
    () => x.run('cash.move', { type: 'in', category: 'purchase', amount: 100 }),
    /no corresponde/,
  );
  assert.throws(
    () => x.run('cash.move', { type: 'out', category: 'inventada', amount: 100, note: 'x' }),
    /categoría válida/,
  );
});

test('anular un movimiento lo saca del saldo pero conserva el registro', () => {
  const x = setup();
  x.run('cash.move', { type: 'in', category: 'initial', amount: 20000 });
  x.run('cash.move', { type: 'out', category: 'purchase', amount: 4000, note: 'Cinta' });
  const movement = cashSummary(x.state).movements.find((item) => item.category === 'purchase');
  x.run('cash.void', { movementId: movement.id });

  const summary = cashSummary(x.state);
  assert.equal(summary.expense, 0);
  assert.equal(summary.balance, 20000);
  const voided = summary.movements.find((item) => item.id === movement.id);
  assert.equal(voided.voidedAt, at);
  assert.throws(() => x.run('cash.void', { movementId: movement.id }), /ya fue anulado/);
  assert.throws(() => x.run('cash.void', { movementId: 'no-existe' }), /no existe/);
});

test('las ventas no afectan la caja del negocio', () => {
  const x = setup();
  x.run('variant.create', {
    name: 'Polera',
    purchasePrice: 1000,
    profitPercent: 0,
    stock: 5,
  });
  const variantId = x.state.variants[0].id;
  x.run('cash.open', {});
  x.run('sale.create', { lines: [{ variantId, quantity: 1 }], method: 'cash' });
  x.run('cash.move', { type: 'in', category: 'initial', amount: 20000 });

  const summary = cashSummary(x.state);
  assert.equal(summary.income, 20000);
  assert.equal(summary.expense, 0);
  assert.equal(summary.balance, 20000);
  assert.equal(summary.movements.length, 1);
});

test('el mismo comando no se aplica dos veces', () => {
  const x = setup();
  const id = 'mov-1';
  x.run('cash.move', { type: 'in', category: 'initial', amount: 20000 }, id);
  const state = x.run('cash.move', { type: 'in', category: 'initial', amount: 20000 }, id);
  assert.equal(state.cashMovements.length, 1);
  assert.equal(cashSummary(state).income, 20000);
});

test('normalizeShop agrega cashMovements a documentos antiguos', () => {
  const legacy = { ...emptyShop() };
  delete legacy.cashMovements;
  const normalized = normalizeShop(legacy);
  assert.deepEqual(normalized.cashMovements, []);
  assert.equal(cashSummary(normalized).balance, 0);
});
