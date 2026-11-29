import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyCommand,
  attributesOf,
  emptyShop,
  normalizeShop,
  salePrice,
  variantLabel,
} from '../src/index.ts';

const at = '2026-11-29T12:00:00.000Z';
const uuid = () => crypto.randomUUID();

function run(state, kind, payload = {}, id = uuid()) {
  return applyCommand(state, { kind, payload, id }, at);
}

function withClient(state) {
  return run(state, 'client.save', { name: 'Camila', phone: '', notes: '' });
}

test('normalizeShop migra talla/color a atributos y rellena colecciones nuevas', () => {
  const legacy = {
    clients: [],
    variants: [
      { id: 'v1', name: 'Polera', size: 'M', color: 'Azul', price: 1000, stock: 2 },
    ],
    orders: [
      {
        id: 'o1',
        number: 1,
        clientId: 'c1',
        lines: [
          {
            variantId: 'v1',
            name: 'Polera',
            size: 'M',
            color: 'Azul',
            price: 1000,
            quantity: 1,
            reserved: 0,
          },
        ],
        total: 1000,
        notes: '',
        createdAt: at,
        status: 'pending',
        paymentMode: 'now',
        method: 'cash',
        dueDate: '2026-11-29',
        dueHistory: [],
      },
    ],
    supplies: [],
    movements: [],
    operations: [],
  };
  const shop = normalizeShop(legacy);
  assert.equal(shop.schemaVersion, 2);
  assert.deepEqual(attributesOf(shop.variants[0]), [
    { name: 'Talla', value: 'M' },
    { name: 'Color', value: 'Azul' },
  ]);
  assert.deepEqual(shop.orders[0].lines[0].attributes, [
    { name: 'Talla', value: 'M' },
    { name: 'Color', value: 'Azul' },
  ]);
  assert.deepEqual(shop.suppliers, []);
  assert.deepEqual(shop.stores, []);
  assert.deepEqual(shop.priceChanges, []);
});

test('salePrice calcula markup, margen sobre venta y redondeos', () => {
  assert.equal(salePrice(10000, 30), 13000);
  assert.equal(salePrice(10000, 30, 'margin'), 14286);
  assert.equal(salePrice(10000, 30, 'markup', '990'), 12990);
  assert.equal(salePrice(10000, 30, 'markup', '500'), 13000);
  assert.throws(() => salePrice(10000, 100, 'margin'), /menor que 100/);
});

test('variant.save crea productos genéricos con atributos, SKU y precio calculado', () => {
  let shop = emptyShop();
  shop = run(shop, 'variant.save', {
    name: 'Coca-Cola',
    attributes: [{ name: 'Formato', value: '1.5 L' }],
    sku: 'CC-15',
    barcode: '7801234567890',
    purchasePrice: 1000,
    profitPercent: 30,
    stock: 12,
    minStock: 3,
  });
  const variant = shop.variants[0];
  assert.equal(variant.price, 1300);
  assert.equal(variant.sku, 'CC-15');
  assert.equal(variant.minStock, 3);
  assert.equal(variantLabel(variant), 'Coca-Cola · 1.5 L');

  shop = run(shop, 'variant.save', {
    variantId: variant.id,
    name: 'Coca-Cola',
    purchasePrice: 1200,
    profitPercent: 25,
  });
  assert.equal(shop.variants[0].price, 1500);

  assert.throws(
    () =>
      run(shop, 'variant.save', {
        name: 'Otra',
        sku: 'cc-15',
        purchasePrice: 1000,
        profitPercent: 10,
        stock: 1,
      }),
    /SKU/,
  );

  assert.throws(
    () =>
      run(shop, 'variant.save', {
        name: 'Coca-Cola',
        attributes: [{ name: 'Formato', value: '1.5 L' }],
        purchasePrice: 1000,
        profitPercent: 10,
        stock: 1,
      }),
    /mismos atributos/,
  );
});

test('variant.prices aplica precios masivos, redondeo e historial', () => {
  let shop = emptyShop();
  shop = run(shop, 'variant.save', {
    name: 'Producto A',
    attributes: [{ name: 'Color', value: 'Rojo' }],
    purchasePrice: 10000,
    profitPercent: 20,
    stock: 1,
  });
  shop = run(shop, 'variant.save', {
    name: 'Producto B',
    purchasePrice: 5000,
    profitPercent: 20,
    stock: 1,
  });

  shop = run(shop, 'variant.prices', {
    mode: 'markup',
    rounding: '990',
    items: shop.variants.map((variant) => ({
      variantId: variant.id,
      profitPercent: 30,
    })),
  });

  assert.equal(shop.variants[0].price, 12990);
  assert.equal(shop.variants[1].price, 6990);
  assert.equal(shop.priceChanges.length, 1);
  assert.equal(shop.priceChanges[0].items.length, 2);
  assert.equal(shop.priceChanges[0].rounding, '990');

  assert.throws(
    () =>
      run(shop, 'variant.prices', {
        items: [{ variantId: shop.variants[0].id, profitPercent: 20 }],
        rounding: '10',
      }),
    /Redondeo/,
  );
});

test('proveedores guardan geolocalización y se archivan', () => {
  let shop = emptyShop();
  shop = run(shop, 'supplier.save', {
    name: 'Distribuidora Sur',
    contactName: 'Ana',
    phone: '+56 9 1111 2222',
    lat: -33.4489,
    lng: -70.6693,
    accuracy: 12,
  });
  const supplier = shop.suppliers[0];
  assert.equal(supplier.lat, -33.4489);
  assert.ok(supplier.geoUpdatedAt);

  assert.throws(
    () => run(shop, 'supplier.save', { name: 'Otro', lat: -33 }),
    /latitud y longitud/,
  );
  assert.throws(
    () => run(shop, 'supplier.save', { name: 'Otro', lat: 91, lng: 0 }),
    /Latitud/,
  );

  shop = run(shop, 'supplier.archive', { supplierId: supplier.id });
  assert.equal(shop.suppliers[0].active, false);
});

test('tiendas mantienen una predeterminada y reasignan al archivar', () => {
  let shop = emptyShop();
  shop = run(shop, 'store.save', { name: 'Sucursal Centro', address: 'Ahumada 1' });
  assert.equal(shop.stores[0].isDefault, true);

  shop = run(shop, 'store.save', { name: 'Sucursal Norte', isDefault: true });
  assert.equal(shop.stores[0].isDefault, false);
  assert.equal(shop.stores[1].isDefault, true);

  shop = run(shop, 'store.setDefault', { storeId: shop.stores[0].id });
  assert.equal(shop.stores[0].isDefault, true);

  shop = run(shop, 'store.archive', { storeId: shop.stores[0].id });
  assert.equal(shop.stores[0].active, false);
  assert.equal(shop.stores[1].isDefault, true);
});

test('categorías se validan y no se archivan si tienen productos', () => {
  let shop = emptyShop();
  shop = run(shop, 'category.save', { name: 'Bebidas', attributes: ['Formato'] });
  const category = shop.categories[0];

  shop = run(shop, 'variant.save', {
    name: 'Jugo',
    categoryId: category.id,
    attributes: [{ name: 'Formato', value: '1 L' }],
    purchasePrice: 1000,
    profitPercent: 20,
    stock: 1,
  });
  assert.equal(shop.variants[0].categoryId, category.id);
  assert.throws(
    () => run(shop, 'category.archive', { categoryId: category.id }),
    /productos asignados/,
  );
});

test('encargos registran proveedor y costo unitario', () => {
  let shop = withClient(emptyShop());
  shop = run(shop, 'variant.save', {
    name: 'Producto',
    purchasePrice: 1000,
    profitPercent: 20,
    stock: 0,
  });
  shop = run(shop, 'supplier.save', { name: 'Proveedor' });
  const clientId = shop.clients[0].id;
  const variantId = shop.variants[0].id;
  const supplierId = shop.suppliers[0].id;
  shop = run(shop, 'order.create', {
    clientId,
    lines: [{ variantId, quantity: 2 }],
    paymentMode: 'now',
    method: 'cash',
  });
  const orderId = shop.orders[0].id;
  shop = run(shop, 'supply.create', {
    orderId,
    variantId,
    quantity: 2,
    supplierId,
    unitCost: 900,
    eta: '',
  });
  assert.equal(shop.supplies[0].supplierId, supplierId);
  assert.equal(shop.supplies[0].unitCost, 900);
});
