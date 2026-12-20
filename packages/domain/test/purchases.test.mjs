import test from 'node:test';
import assert from 'node:assert/strict';
import { applyCommand, emptyShop, normalizeShop } from '../src/index.ts';

const at = '2026-12-20T10:00:00.000Z';

function setup() {
  let state = emptyShop();
  function run(kind, payload = {}, id = crypto.randomUUID(), when = at) {
    state = applyCommand(state, { kind, payload, id }, when);
    return state;
  }
  const supplier = run('supplier.save', {
    name: 'Distribuidora Norte',
    contactName: 'Ana',
    phone: '+56911111111',
  }).suppliers[0];
  return { run, supplier, get state() { return state; } };
}

test('registra una compra con proveedor, detalle y montos', () => {
  const x = setup();
  x.run('purchase.save', {
    description: '100 bolsas kraft medianas',
    date: '2026-12-19',
    supplierId: x.supplier.id,
    total: 45000,
    paidAmount: 30000,
    notes: 'Boleta 1234',
  });
  const purchase = x.state.purchases[0];
  assert.ok(purchase.id);
  assert.equal(purchase.description, '100 bolsas kraft medianas');
  assert.equal(purchase.date, '2026-12-19');
  assert.equal(purchase.supplierId, x.supplier.id);
  assert.equal(purchase.total, 45000);
  assert.equal(purchase.paidAmount, 30000);
  assert.equal(purchase.notes, 'Boleta 1234');
  assert.equal(purchase.createdAt, at);
  assert.equal(purchase.updatedAt, undefined);

  // Si no se indica monto pagado, se asume pagada completa.
  x.run('purchase.save', {
    description: 'Cinta adhesiva',
    date: '2026-12-20',
    total: 5000,
  });
  assert.equal(x.state.purchases[1].paidAmount, 5000);
  assert.equal(x.state.purchases[1].supplierId, undefined);
  assert.equal(x.state.purchases[1].notes, '');
});

test('edita, cambia proveedor y quita proveedor de una compra', () => {
  const x = setup();
  x.run('purchase.save', {
    description: 'Etiquetas térmicas',
    date: '2026-12-18',
    total: 20000,
    paidAmount: 0,
  });
  const purchase = x.state.purchases[0];

  x.run(
    'purchase.save',
    {
      purchaseId: purchase.id,
      description: 'Etiquetas térmicas 10x15',
      date: '2026-12-18',
      supplierId: x.supplier.id,
      total: 22000,
      paidAmount: 15000,
    },
    crypto.randomUUID(),
    '2026-12-20T11:00:00.000Z',
  );
  const edited = x.state.purchases[0];
  assert.equal(x.state.purchases.length, 1);
  assert.equal(edited.description, 'Etiquetas térmicas 10x15');
  assert.equal(edited.supplierId, x.supplier.id);
  assert.equal(edited.total, 22000);
  assert.equal(edited.paidAmount, 15000);
  assert.equal(edited.createdAt, at);
  assert.equal(edited.updatedAt, '2026-12-20T11:00:00.000Z');

  x.run('purchase.save', {
    purchaseId: purchase.id,
    description: 'Etiquetas térmicas 10x15',
    date: '2026-12-18',
    total: 22000,
    paidAmount: 22000,
  });
  assert.equal(x.state.purchases[0].supplierId, undefined);
  assert.equal(x.state.purchases[0].paidAmount, 22000);
});

test('valida detalle, fecha, montos y proveedor', () => {
  const x = setup();
  assert.throws(
    () => x.run('purchase.save', { description: '  ', date: '2026-12-20', total: 1000 }),
    /Qué compraste/,
  );
  assert.throws(
    () => x.run('purchase.save', { description: 'Cajas', date: '2026-02-30', total: 1000 }),
    /fecha no es válida/,
  );
  assert.throws(
    () => x.run('purchase.save', { description: 'Cajas', date: '2026-12-20', total: 0 }),
    /Monto total/,
  );
  assert.throws(
    () =>
      x.run('purchase.save', {
        description: 'Cajas',
        date: '2026-12-20',
        total: 1000,
        paidAmount: 1500,
      }),
    /no puede superar el total/,
  );
  assert.throws(
    () =>
      x.run('purchase.save', {
        description: 'Cajas',
        date: '2026-12-20',
        total: 1000,
        supplierId: 'no-existe',
      }),
    /proveedor no existe/,
  );
  assert.throws(
    () =>
      x.run('purchase.save', {
        purchaseId: 'no-existe',
        description: 'Cajas',
        date: '2026-12-20',
        total: 1000,
      }),
    /compra no existe/,
  );
  assert.equal(x.state.purchases.length, 0);
});

test('elimina una compra y es idempotente por id de comando', () => {
  const x = setup();
  x.run('purchase.save', {
    description: 'Hilo encerado',
    date: '2026-12-20',
    total: 3000,
  });
  const purchase = x.state.purchases[0];
  x.run('purchase.remove', { purchaseId: purchase.id });
  assert.equal(x.state.purchases.length, 0);
  assert.throws(
    () => x.run('purchase.remove', { purchaseId: purchase.id }),
    /compra no existe/,
  );

  const id = 'purchase-1';
  x.run('purchase.save', { description: 'Cajas', date: '2026-12-20', total: 1000 }, id);
  x.run('purchase.save', { description: 'Cajas', date: '2026-12-20', total: 1000 }, id);
  assert.equal(x.state.purchases.length, 1);
});

test('mantiene el precio unitario y el nombre registrados aunque cambie el inventario', () => {
  const x = setup();
  x.run('variant.save', {
    name: 'Bolsa kraft',
    attributes: [{ name: 'Tamaño', value: 'Mediana' }],
    purchasePrice: 400,
    profitPercent: 30,
    priceMode: 'markup',
  });
  const variant = x.state.variants[0];

  x.run('purchase.save', {
    description: '10 bolsas kraft medianas',
    date: '2026-12-20',
    supplierId: x.supplier.id,
    total: 4000,
    paidAmount: 4000,
    items: [{ variantId: variant.id, quantity: 10, unitPrice: 400 }],
  });
  const purchase = x.state.purchases[0];
  assert.deepEqual(purchase.items, [
    {
      variantId: variant.id,
      name: 'Bolsa kraft · Mediana',
      quantity: 10,
      unitPrice: 400,
    },
  ]);

  // El costo y el nombre cambian en inventario; la compra no debe cambiar.
  x.run('variant.save', {
    variantId: variant.id,
    name: 'Bolsa kraft premium',
    purchasePrice: 900,
    profitPercent: 30,
    priceMode: 'markup',
  });
  x.run('variant.prices', {
    mode: 'markup',
    items: [{ variantId: variant.id, profitPercent: 50 }],
  });
  assert.equal(x.state.variants[0].purchasePrice, 900);
  assert.equal(x.state.purchases[0].items[0].unitPrice, 400);
  assert.equal(x.state.purchases[0].items[0].name, 'Bolsa kraft · Mediana');
  assert.equal(x.state.purchases[0].total, 4000);

  // Editar la compra sin reenviar el precio conserva el precio registrado.
  x.run('purchase.save', {
    purchaseId: purchase.id,
    description: '15 bolsas kraft medianas',
    date: '2026-12-20',
    supplierId: x.supplier.id,
    total: 6000,
    paidAmount: 6000,
    items: [{ variantId: variant.id, quantity: 15 }],
  });
  const edited = x.state.purchases[0];
  assert.equal(edited.items[0].quantity, 15);
  assert.equal(edited.items[0].unitPrice, 400);
  assert.equal(edited.items[0].name, 'Bolsa kraft · Mediana');

  // Una compra nueva que no indica precio toma el costo actual del inventario.
  x.run('purchase.save', {
    description: 'Bolsa adicional',
    date: '2026-12-20',
    total: 900,
    items: [{ variantId: variant.id, quantity: 1 }],
  });
  const latest = x.state.purchases[1];
  assert.equal(latest.items[0].unitPrice, 900);
  assert.equal(latest.items[0].name, 'Bolsa kraft premium · Mediana');
});

test('valida los productos incluidos en una compra', () => {
  const x = setup();
  x.run('variant.save', {
    name: 'Caja sin costo',
    priceSource: 'direct',
    price: 2000,
  });
  const variant = x.state.variants[0];

  assert.throws(
    () =>
      x.run('purchase.save', {
        description: 'Cajas',
        date: '2026-12-20',
        total: 2000,
        items: [{ variantId: variant.id, quantity: 1 }],
      }),
    /ingresa el precio unitario/,
  );
  assert.throws(
    () =>
      x.run('purchase.save', {
        description: 'Cajas',
        date: '2026-12-20',
        total: 2000,
        items: [{ variantId: 'no-existe', quantity: 1, unitPrice: 2000 }],
      }),
    /producto no existe/,
  );
  assert.throws(
    () =>
      x.run('purchase.save', {
        description: 'Cajas',
        date: '2026-12-20',
        total: 4000,
        items: [
          { variantId: variant.id, quantity: 1, unitPrice: 2000 },
          { variantId: variant.id, quantity: 1, unitPrice: 2000 },
        ],
      }),
    /una sola línea/,
  );
  assert.equal(x.state.purchases.length, 0);
});

test('normalizeShop agrega purchases e items a documentos antiguos', () => {
  const legacy = { ...emptyShop() };
  delete legacy.purchases;
  const normalized = normalizeShop(legacy);
  assert.deepEqual(normalized.purchases, []);

  const withLegacyPurchase = normalizeShop({
    ...emptyShop(),
    purchases: [
      {
        id: 'compra-antigua',
        description: 'Cajas',
        date: '2026-12-20',
        total: 2000,
        paidAmount: 2000,
        notes: '',
        createdAt: at,
      },
    ],
  });
  assert.deepEqual(withLegacyPurchase.purchases[0].items, []);
});
