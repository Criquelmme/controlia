import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyCommand,
  emptyShop,
  FERIA_CLIENT_ID,
  FERIA_CLIENT_NAME,
  isDirectSale,
  salesOnDay,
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
  run('cash.open', {});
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

test('salesOnDay suma solo las ventas entregadas y pagadas en la fecha indicada', () => {
  const x = setup(10);
  x.run('sale.create', { lines: [{ variantId: x.id, quantity: 2 }], method: 'cash' });
  x.run('sale.create', { lines: [{ variantId: x.id, quantity: 1 }], method: 'transfer' });

  const day = salesOnDay(x.state, '2026-12-14');
  assert.equal(day.count, 2);
  assert.equal(day.total, x.price * 3);
  assert.equal(day.byMethod.cash, x.price * 2);
  assert.equal(day.byMethod.transfer, x.price);
  assert.equal(day.orders.length, 2);

  assert.equal(salesOnDay(x.state, '2026-12-15').total, 0);
});

test('salesOnDay usa la fecha de Chile, no el prefijo UTC del timestamp', () => {
  const x = setup(10);
  // 22:30 del 14 dic en Chile (UTC-3) = 01:30 UTC del 15 dic.
  const late = applyCommand(
    x.state,
    {
      kind: 'sale.create',
      payload: { lines: [{ variantId: x.id, quantity: 1 }], method: 'cash' },
      id: crypto.randomUUID(),
    },
    '2026-12-15T01:30:00.000Z',
  );

  assert.equal(salesOnDay(late, '2026-12-14').count, 1);
  assert.equal(salesOnDay(late, '2026-12-14').total, x.price);
  assert.equal(salesOnDay(late, '2026-12-15').count, 0);
});

test('isDirectSale distingue ventas de Vender de pedidos con cliente', () => {
  const x = setup(10);
  const sale = x.run('sale.create', {
    lines: [{ variantId: x.id, quantity: 1 }],
    method: 'cash',
  }).orders[0];
  assert.equal(isDirectSale(sale), true);

  x.run('client.save', {
    name: 'Ana',
    phone: '+56911111111',
    notes: '',
  });
  const clientId = x.state.clients.at(-1).id;
  const order = x.run('order.create', {
    clientId,
    lines: [{ variantId: x.id, quantity: 1 }],
    paymentMode: 'later',
    method: 'cash',
    dueDate: '2026-12-20',
  }).orders.at(-1);
  assert.equal(isDirectSale(order), false);
});

test('permite vender sin stock y deja el stock en negativo', () => {
  const x = setup(0);
  const sale = x.run('sale.create', {
    lines: [{ variantId: x.id, quantity: 2 }],
    method: 'cash',
  }).orders[0];
  assert.equal(sale.status, 'delivered');
  assert.equal(sale.lines[0].delivered, 2);
  assert.equal(x.state.variants[0].stock, -2);
  const last = x.state.movements.at(-1);
  assert.equal(last.delta, -2);
  assert.match(last.reason, /Venta #/);
});

test('agregar stock después de vender sin stock recupera las existencias', () => {
  const x = setup(0);
  x.run('sale.create', { lines: [{ variantId: x.id, quantity: 2 }], method: 'cash' });
  x.run('stock.adjust', { variantId: x.id, delta: 1, reason: 'Reposición' });
  assert.equal(x.state.variants[0].stock, -1);
  x.run('stock.adjust', { variantId: x.id, delta: 3, reason: 'Reposición' });
  assert.equal(x.state.variants[0].stock, 2);
  assert.throws(
    () => x.run('stock.adjust', { variantId: x.id, delta: -3, reason: 'Error' }),
    /reservad/,
  );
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
