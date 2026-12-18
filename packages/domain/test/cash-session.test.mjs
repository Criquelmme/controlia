import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyCommand,
  cashSessionSummary,
  emptyShop,
  normalizeShop,
  openCashSession,
  salesOnDay,
  salesByDay,
  salesDayLedger,
  salesInRange,
  salesLedgerForSession,
  summarizeSalesDays,
} from '../src/index.ts';

const openedAt = '2026-12-14T10:00:00.000Z';

function shopWithProduct(stock = 10) {
  const shop = applyCommand(
    emptyShop(),
    {
      kind: 'variant.create',
      payload: {
        name: 'Polera',
        purchasePrice: 10000,
        profitPercent: 0,
        stock,
      },
      id: crypto.randomUUID(),
    },
    openedAt,
  );
  return { shop, variantId: shop.variants[0].id, price: shop.variants[0].price };
}

function run(state, kind, payload, at) {
  return applyCommand(state, { kind, payload, id: crypto.randomUUID() }, at);
}

test('abrir y cerrar caja: solo una caja abierta a la vez', () => {
  const { shop } = shopWithProduct();
  const opened = run(shop, 'cash.open', { openingAmount: 10000 }, openedAt);
  const session = openCashSession(opened);
  assert.ok(session);
  assert.equal(session.openingAmount, 10000);

  assert.throws(() => run(opened, 'cash.open', {}, openedAt), /Ya hay una caja abierta/);

  const closed = run(opened, 'cash.close', {}, '2026-12-14T23:00:00.000Z');
  assert.equal(openCashSession(closed), undefined);
  assert.equal(closed.cashSessions[0].closedAt, '2026-12-14T23:00:00.000Z');
  assert.throws(() => run(closed, 'cash.close', {}, '2026-12-14T23:10:00.000Z'), /No hay una caja abierta/);
});

test('vender exige caja abierta', () => {
  const { shop, variantId } = shopWithProduct();
  assert.throws(
    () => run(shop, 'sale.create', { lines: [{ variantId, quantity: 1 }], method: 'cash' }, openedAt),
    /Abre la caja antes de vender/,
  );
});

test('las ventas de una caja que cruza medianoche quedan en el mismo turno', () => {
  const { shop, variantId, price } = shopWithProduct();
  let state = run(shop, 'cash.open', { openingAmount: 5000 }, openedAt);
  const beforeMidnight = run(
    state,
    'sale.create',
    { lines: [{ variantId, quantity: 2 }], method: 'cash' },
    '2026-12-15T02:30:00.000Z', // 23:30 del 14 en Chile
  );
  const afterMidnight = run(
    beforeMidnight,
    'sale.create',
    { lines: [{ variantId, quantity: 1 }], method: 'debit' },
    '2026-12-15T04:30:00.000Z', // 01:30 del 15 en Chile
  );
  state = run(afterMidnight, 'cash.close', {}, '2026-12-15T05:00:00.000Z');

  const session = state.cashSessions[0];
  const summary = cashSessionSummary(state, session);
  assert.equal(summary.count, 2);
  assert.equal(summary.total, price * 3);
  assert.equal(summary.byMethod.cash, price * 2);
  assert.equal(summary.byMethod.debit, price);
  assert.equal(summary.session.openedAt, openedAt);
  assert.equal(summary.session.closedAt, '2026-12-15T05:00:00.000Z');
});

test('cierre calcula efectivo esperado, contado y diferencia', () => {
  const { shop, variantId, price } = shopWithProduct();
  let state = run(shop, 'cash.open', { openingAmount: 10000 }, openedAt);
  // Venta en efectivo
  state = run(
    state,
    'sale.create',
    { lines: [{ variantId, quantity: 1 }], method: 'cash' },
    '2026-12-14T11:00:00.000Z',
  );
  // Venta con débito (no entra al efectivo)
  state = run(
    state,
    'sale.create',
    { lines: [{ variantId, quantity: 1 }], method: 'debit' },
    '2026-12-14T11:10:00.000Z',
  );
  // Entrada y salida manual del turno
  state = run(state, 'cash.move', { type: 'in', category: 'other_in', amount: 2000 }, '2026-12-14T12:00:00.000Z');
  state = run(
    state,
    'cash.move',
    { type: 'out', category: 'purchase', amount: 3000, note: 'Bolsas' },
    '2026-12-14T12:30:00.000Z',
  );
  // Devolución en efectivo de la venta
  const orderId = state.orders[0].id;
  state = run(
    state,
    'refund.create',
    {
      orderId,
      lines: [{ variantId, quantity: 1, restock: true }],
      method: 'cash',
      reason: 'Cambio',
    },
    '2026-12-14T13:00:00.000Z',
  );

  const expected = 10000 + price + 2000 - 3000 - price;
  state = run(
    state,
    'cash.close',
    { countedAmount: expected - 500, closeNote: 'Faltó una moneda' },
    '2026-12-14T14:00:00.000Z',
  );

  const closed = state.cashSessions[0];
  assert.equal(closed.expectedCash, expected);
  assert.equal(closed.countedAmount, expected - 500);
  assert.equal(closed.difference, -500);
  assert.equal(closed.closeNote, 'Faltó una moneda');
  const summary = cashSessionSummary(state, closed);
  assert.equal(summary.cashSales, price);
  assert.equal(summary.cashIn, 2000);
  assert.equal(summary.cashOut, 3000);
  assert.equal(summary.cashRefunds, price);
});

test('cerrar sin efectivo contado no inventa diferencia', () => {
  const { shop } = shopWithProduct();
  let state = run(shop, 'cash.open', { openingAmount: 4000 }, openedAt);
  state = run(state, 'cash.close', {}, '2026-12-14T15:00:00.000Z');
  assert.equal(state.cashSessions[0].expectedCash, 4000);
  assert.equal(state.cashSessions[0].countedAmount, undefined);
  assert.equal(state.cashSessions[0].difference, undefined);
});

test('pagos y devoluciones exigen caja abierta y se asocian al turno', () => {
  const { shop, variantId, price } = shopWithProduct();
  let state = run(shop, 'client.save', { name: 'Ana', phone: '', notes: '' }, openedAt);
  const clientId = state.clients[0].id;
  state = run(
    state,
    'order.create',
    {
      clientId,
      lines: [{ variantId, quantity: 1 }],
      paymentMode: 'later',
      method: 'cash',
      dueDate: '2026-12-20',
    },
    openedAt,
  );
  const orderId = state.orders[0].id;

  assert.throws(
    () => run(state, 'payment.record', { orderId, method: 'cash' }, openedAt),
    /Abre la caja antes de registrar el pago/,
  );

  state = run(state, 'cash.open', {}, openedAt);
  state = run(state, 'payment.record', { orderId, method: 'cash' }, '2026-12-14T16:00:00.000Z');
  const sessionId = state.cashSessions[0].id;
  assert.equal(state.orders[0].cashSessionId, sessionId);

  const summary = cashSessionSummary(state, state.cashSessions[0]);
  assert.equal(summary.total, price);
  assert.equal(summary.count, 1);

  state = run(state, 'cash.close', {}, '2026-12-14T17:00:00.000Z');
  assert.throws(
    () =>
      run(
        state,
        'refund.create',
        {
          orderId,
          lines: [{ variantId, quantity: 1, restock: true }],
          method: 'cash',
          reason: 'Cambio',
        },
        '2026-12-14T18:00:00.000Z',
      ),
    /Abre la caja antes de registrar la devolución/,
  );
});

test('salesByDay separa cajas y agrupa ventas antiguas sin caja por fecha', () => {
  const { shop, variantId, price } = shopWithProduct();
  // Venta antigua sin caja (simula dato previo a la función): se vende con una
  // caja temporal y luego se quitan cajas y cashSessionId del documento.
  let legacy = run(shop, 'cash.open', {}, '2026-12-13T14:00:00.000Z');
  legacy = run(
    legacy,
    'sale.create',
    { lines: [{ variantId, quantity: 1 }], method: 'cash' },
    '2026-12-13T15:00:00.000Z',
  );
  legacy = run(legacy, 'cash.close', {}, '2026-12-13T16:00:00.000Z');
  const legacyShop = {
    ...legacy,
    cashSessions: [],
    orders: legacy.orders.map((order) => ({ ...order, cashSessionId: undefined })),
  };

  let state = run(legacyShop, 'cash.open', { openingAmount: 1000 }, openedAt);
  state = run(
    state,
    'sale.create',
    { lines: [{ variantId, quantity: 2 }], method: 'transfer' },
    '2026-12-14T15:00:00.000Z',
  );
  state = run(state, 'cash.close', {}, '2026-12-15T02:00:00.000Z');

  const days = salesByDay(state);
  assert.equal(days.length, 2);
  assert.equal(days[0].kind, 'session');
  assert.equal(days[0].total, price * 2);
  assert.equal(days[0].byMethod.transfer, price * 2);
  assert.equal(days[0].closedAt, '2026-12-15T02:00:00.000Z');
  assert.equal(days[1].kind, 'day');
  assert.equal(days[1].day, '2026-12-13');
  assert.equal(days[1].total, price);
  assert.equal(days[1].orders.length, 1);
});

test('salesInRange filtra por fecha comercial y una caja que cruza medianoche es un solo día', () => {
  const { shop, variantId, price } = shopWithProduct();
  // Caja abierta el 14 dic a las 23:30 en Chile y cerrada el 15 dic a las 01:30.
  let state = run(shop, 'cash.open', { openingAmount: 0 }, '2026-12-15T02:30:00.000Z');
  state = run(
    state,
    'sale.create',
    { lines: [{ variantId, quantity: 1 }], method: 'cash' },
    '2026-12-15T03:00:00.000Z', // 00:00 del 15 en Chile, aún dentro de la caja del 14
  );
  state = run(state, 'cash.close', {}, '2026-12-15T04:30:00.000Z');

  const days = salesByDay(state);
  assert.equal(days[0].businessDay, '2026-12-14');
  assert.equal(days[0].total, price);

  assert.equal(salesInRange(state, '2026-12-14', '2026-12-14').length, 1);
  assert.equal(salesInRange(state, '2026-12-15', '2026-12-15').length, 0);
  assert.equal(salesInRange(state, '2026-12-01', '2026-12-31').length, 1);
  assert.equal(salesInRange(state).length, 1);

  const summary = summarizeSalesDays(salesInRange(state, '2026-12-14', '2026-12-14'));
  assert.equal(summary.total, price);
  assert.equal(summary.count, 1);
  assert.equal(summary.byMethod.cash, price);
  assert.equal(summary.days, 1);
});

test('una devolución en efectivo descuenta el total y el método del día y del turno', () => {
  const { shop, variantId, price } = shopWithProduct(10);
  let state = run(shop, 'cash.open', { openingAmount: 5000 }, '2026-12-14T10:00:00.000Z');
  state = run(
    state,
    'sale.create',
    { lines: [{ variantId, quantity: 2 }], method: 'cash' },
    '2026-12-14T11:00:00.000Z',
  );
  const orderId = state.orders[0].id;
  state = run(
    state,
    'refund.create',
    {
      orderId,
      lines: [{ variantId, quantity: 1, restock: true }],
      method: 'cash',
      reason: 'Error de precio',
    },
    '2026-12-14T12:00:00.000Z',
  );

  const day = salesOnDay(state, '2026-12-14');
  assert.equal(day.total, price);
  assert.equal(day.byMethod.cash, price);
  assert.equal(day.refunds, price);

  const summary = cashSessionSummary(state, state.cashSessions[0]);
  assert.equal(summary.total, price);
  assert.equal(summary.byMethod.cash, price);
  assert.equal(summary.refunds, price);
  assert.equal(summary.cashRefunds, price);
  assert.equal(summary.cashSales, price * 2);
  assert.equal(summary.expectedCash, 5000 + price * 2 - price);

  const days = salesByDay(state);
  assert.equal(days[0].total, price);
  assert.equal(days[0].byMethod.cash, price);
  assert.equal(days[0].refunds, price);
  const ledger = salesLedgerForSession(state, state.cashSessions[0].id);
  assert.equal(ledger.length, 2);
  assert.equal(ledger[0].type, 'refund');
  assert.equal(ledger[0].refund.amount, price);
  assert.equal(ledger[0].order.id, orderId);
  assert.equal(ledger[1].type, 'sale');
  assert.equal(salesDayLedger(state, days[0]).length, 2);
  const range = summarizeSalesDays(days);
  assert.equal(range.total, price);
  assert.equal(range.byMethod.cash, price);
  assert.equal(range.refunds, price);
});

test('una devolución de una venta anterior descuenta el día en que se devuelve', () => {
  const { shop, variantId, price } = shopWithProduct(10);
  // Día 1: venta en efectivo y cierre.
  let state = run(shop, 'cash.open', { openingAmount: 0 }, '2026-12-14T10:00:00.000Z');
  state = run(
    state,
    'sale.create',
    { lines: [{ variantId, quantity: 1 }], method: 'cash' },
    '2026-12-14T11:00:00.000Z',
  );
  const orderId = state.orders[0].id;
  state = run(state, 'cash.close', {}, '2026-12-14T20:00:00.000Z');

  // Día 2: se abre caja, se devuelve la venta del día 1 y se hace otra venta.
  state = run(state, 'cash.open', { openingAmount: 0 }, '2026-12-15T10:00:00.000Z');
  state = run(
    state,
    'refund.create',
    {
      orderId,
      lines: [{ variantId, quantity: 1, restock: true }],
      method: 'cash',
      reason: 'Error de precio',
    },
    '2026-12-15T11:00:00.000Z',
  );
  state = run(
    state,
    'sale.create',
    { lines: [{ variantId, quantity: 1 }], method: 'transfer' },
    '2026-12-15T12:00:00.000Z',
  );

  const day1 = salesOnDay(state, '2026-12-14');
  assert.equal(day1.total, price);
  assert.equal(day1.refunds, 0);
  const day2 = salesOnDay(state, '2026-12-15');
  assert.equal(day2.total, 0);
  assert.equal(day2.byMethod.cash, -price);
  assert.equal(day2.byMethod.transfer, price);
  assert.equal(day2.refunds, price);

  const days = salesByDay(state);
  const day2Entry = days.find((item) => item.businessDay === '2026-12-15');
  const day1Entry = days.find((item) => item.businessDay === '2026-12-14');
  assert.equal(day2Entry.total, 0);
  assert.equal(day2Entry.refunds, price);
  assert.equal(day2Entry.byMethod.cash, -price);
  assert.equal(day1Entry.total, price);
  assert.equal(day1Entry.refunds, 0);
});

test('normalizeShop agrega cashSessions a documentos antiguos', () => {
  const legacy = { ...emptyShop() };
  delete legacy.cashSessions;
  const normalized = normalizeShop(legacy);
  assert.deepEqual(normalized.cashSessions, []);
  assert.equal(openCashSession(normalized), undefined);
});

test('anular un movimiento de una caja cerrada recalcula su arqueo', () => {
  const { shop } = shopWithProduct();
  let state = run(shop, 'cash.open', { openingAmount: 10000 }, openedAt);
  state = run(
    state,
    'cash.move',
    { type: 'out', category: 'expense', amount: 1500, note: 'Movilización' },
    '2026-12-14T11:00:00.000Z',
  );
  const movementId = state.cashMovements[0].id;
  state = run(
    state,
    'cash.close',
    { countedAmount: 8450 },
    '2026-12-14T12:00:00.000Z',
  );
  assert.equal(state.cashSessions[0].expectedCash, 8500);
  assert.equal(state.cashSessions[0].difference, -50);

  state = run(state, 'cash.void', { movementId }, '2026-12-14T13:00:00.000Z');
  assert.equal(state.cashSessions[0].expectedCash, 10000);
  assert.equal(state.cashSessions[0].difference, -1550);
  const summary = cashSessionSummary(state, state.cashSessions[0]);
  assert.equal(summary.cashOut, 0);
  assert.equal(summary.expectedCash, 10000);
  assert.equal(summary.difference, -1550);

  // Snapshot antiguo guardado al cerrar antes del arreglo: se corrige al normalizar.
  const stale = {
    ...state,
    cashSessions: [{ ...state.cashSessions[0], expectedCash: 8500, difference: -50 }],
  };
  const normalized = normalizeShop(stale);
  assert.equal(normalized.cashSessions[0].expectedCash, 10000);
  assert.equal(normalized.cashSessions[0].difference, -1550);
  assert.equal(stale.cashSessions[0].expectedCash, 8500);
});

test('ventas canceladas no cuentan en totales ni en devoluciones', () => {
  const { shop, variantId } = shopWithProduct(10);
  let state = run(shop, 'cash.open', { openingAmount: 0 }, openedAt);
  state = run(
    state,
    'sale.create',
    { lines: [{ variantId, quantity: 2 }], method: 'cash' },
    '2026-12-14T11:00:00.000Z',
  );
  const order = state.orders[0];
  state = run(
    state,
    'refund.create',
    {
      orderId: order.id,
      lines: [{ variantId, quantity: 1, restock: true }],
      method: 'cash',
      reason: 'Error de precio',
    },
    '2026-12-14T12:00:00.000Z',
  );
  const cancelled = {
    ...state,
    orders: state.orders.map((item) =>
      item.id === order.id
        ? { ...item, status: 'cancelled', cancelledAt: '2026-12-14T13:00:00.000Z' }
        : item,
    ),
  };

  const day = salesOnDay(cancelled, '2026-12-14');
  assert.equal(day.total, 0);
  assert.equal(day.count, 0);
  assert.equal(day.refunds, 0);
  assert.equal(day.orders.length, 0);

  const summary = cashSessionSummary(cancelled, cancelled.cashSessions[0]);
  assert.equal(summary.total, 0);
  assert.equal(summary.count, 0);
  assert.equal(summary.refunds, 0);
  assert.equal(summary.expectedCash, 0);
  assert.equal(summary.difference, undefined);

  const days = salesByDay(cancelled);
  const sessionDay = days.find((item) => item.kind === 'session');
  assert.equal(sessionDay.total, 0);
  assert.equal(sessionDay.count, 0);
  assert.equal(sessionDay.refunds, 0);
  assert.equal(summarizeSalesDays(days).count, 0);
  assert.equal(salesLedgerForSession(cancelled, cancelled.cashSessions[0].id).length, 0);
});
