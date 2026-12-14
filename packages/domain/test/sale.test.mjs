import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyCommand,
  emptyShop,
  FERIA_CLIENT_ID,
  FERIA_CLIENT_NAME,
} from '../src/index.ts';

const at = '2026-12-14T10:00:00.000Z';

function setup(stock = 5) {
  let state = emptyShop();
  function run(kind, payload = {}, id = crypto.randomUUID()) {
    state = applyCommand(state, { kind, payload, id }, at);
    return state;
  }
  run('variant.create', {
    name: 'Polera',
    size: 'M',
    color: 'Blanco',
    purchasePrice: 10000,
    profitPercent: 0,
    stock,
  });
  const variant = state.variants[0];
  return { run, get state() { return state; }, get id() { return variant.id; }, get price() { return variant.price; } };
}

test('sale.create registra una venta entregada y pagada con el cliente de feria', () => {
  const x = setup();
  const sale = x.run('sale.create', {
    lines: [{ variantId: x.id, quantity: 2 }],
    method: 'cash',
  }).orders[0];

  assert.equal(sale.status, 'delivered');
  assert.equal(sale.paymentMode, 'now');
  assert.equal(sale.paidAt, at);
  assert.equal(sale.clientId, FERIA_CLIENT_ID);
  assert.equal(sale.total, x.price * 2);
  assert.equal(sale.lines[0].delivered, 2);
  assert.equal(sale.lines[0].reserved, 0);
});

test('crea el cliente de feria una sola vez', () => {
  const x = setup();
  x.run('sale.create', { lines: [{ variantId: x.id, quantity: 1 }], method: 'cash' });
  x.run('sale.create', { lines: [{ variantId: x.id, quantity: 1 }], method: 'cash' });
  assert.equal(x.state.clients.filter((c) => c.id === FERIA_CLIENT_ID).length, 1);
  assert.equal(x.state.clients.find((c) => c.id === FERIA_CLIENT_ID).name, FERIA_CLIENT_NAME);
});

test('descuenta stock al vender', () => {
  const x = setup(10);
  x.run('sale.create', { lines: [{ variantId: x.id, quantity: 3 }], method: 'transfer' });
  assert.equal(x.state.variants[0].stock, 7);
  const last = x.state.movements.at(-1);
  assert.equal(last.delta, -3);
  assert.match(last.reason, /Venta #/);
});

test('usa el precio de regateo cuando viene unitPrice', () => {
  const x = setup();
  const sale = x.run('sale.create', {
    lines: [{ variantId: x.id, quantity: 1, unitPrice: 8000 }],
    method: 'cash',
  }).orders[0];
  assert.equal(sale.total, 8000);
  assert.equal(sale.lines[0].price, 8000);
});

test('calcula el vuelto en efectivo y rechaza recibido menor al total', () => {
  const x = setup();
  const sale = x.run('sale.create', {
    lines: [{ variantId: x.id, quantity: 1 }],
    method: 'cash',
    amountReceived: 20000,
  }).orders[0];
  assert.equal(sale.cashReceived, 20000);
  assert.equal(sale.change, 20000 - x.price);

  const y = setup();
  assert.throws(
    () =>
      y.run('sale.create', {
        lines: [{ variantId: y.id, quantity: 1 }],
        method: 'cash',
        amountReceived: 100,
      }),
    /menor que el total/,
  );
});

test('acepta tarjeta (débito) y rechaza crédito', () => {
  const x = setup();
  const sale = x.run('sale.create', {
    lines: [{ variantId: x.id, quantity: 1 }],
    method: 'debit',
  }).orders[0];
  assert.equal(sale.method, 'debit');
  assert.equal(sale.paymentMethod, 'debit');

  const y = setup();
  assert.throws(
    () => y.run('sale.create', { lines: [{ variantId: y.id, quantity: 1 }], method: 'credit' }),
    /método de pago/,
  );
});

test('registra quién vendió (multi-vendedor)', () => {
  const x = setup();
  const sale = x.run('sale.create', {
    lines: [{ variantId: x.id, quantity: 1 }],
    method: 'cash',
    sellerId: 'vendedor-1',
    sellerName: 'Camila',
  }).orders[0];
  assert.equal(sale.sellerId, 'vendedor-1');
  assert.equal(sale.sellerName, 'Camila');
});

test('es idempotente por id', () => {
  const x = setup(5);
  const id = 'sale-1';
  x.run('sale.create', { lines: [{ variantId: x.id, quantity: 2 }], method: 'cash' }, id);
  x.run('sale.create', { lines: [{ variantId: x.id, quantity: 2 }], method: 'cash' }, id);
  assert.equal(x.state.orders.length, 1);
  assert.equal(x.state.variants[0].stock, 3);
});

test('rechaza líneas vacías o productos duplicados en la venta', () => {
  const x = setup();
  assert.throws(() => x.run('sale.create', { lines: [], method: 'cash' }), /producto/i);
  assert.throws(
    () =>
      x.run('sale.create', {
        lines: [
          { variantId: x.id, quantity: 1 },
          { variantId: x.id, quantity: 1 },
        ],
        method: 'cash',
      }),
    /Agrupa las unidades/,
  );
});
