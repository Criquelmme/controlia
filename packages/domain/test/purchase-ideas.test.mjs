import test from 'node:test';
import assert from 'node:assert/strict';
import { applyCommand, emptyShop, normalizeShop } from '../src/index.ts';

const at = '2026-12-16T10:00:00.000Z';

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

test('crea, edita y valida ideas de compra', () => {
  const x = setup();
  x.run('purchaseIdea.save', {
    title: 'Bolsas kraft medianas',
    notes: 'Con asa y ventana',
    quantity: 100,
    estimatedCost: 45000,
  });
  const idea = x.state.purchaseIdeas[0];
  assert.equal(idea.title, 'Bolsas kraft medianas');
  assert.equal(idea.notes, 'Con asa y ventana');
  assert.equal(idea.quantity, 100);
  assert.equal(idea.estimatedCost, 45000);
  assert.equal(idea.supplierId, undefined);

  x.run(
    'purchaseIdea.save',
    { ideaId: idea.id, title: 'Bolsas kraft grandes', quantity: 50, estimatedCost: 60000 },
    crypto.randomUUID(),
    '2026-12-16T11:00:00.000Z',
  );
  assert.equal(x.state.purchaseIdeas.length, 1);
  assert.equal(x.state.purchaseIdeas[0].title, 'Bolsas kraft grandes');
  assert.equal(x.state.purchaseIdeas[0].quantity, 50);
  assert.equal(x.state.purchaseIdeas[0].updatedAt, '2026-12-16T11:00:00.000Z');
  assert.equal(x.state.purchaseIdeas[0].createdAt, at);

  assert.throws(() => x.run('purchaseIdea.save', { title: '   ' }), /Qué comprar/);
  assert.throws(
    () => x.run('purchaseIdea.save', { title: 'Cinta', quantity: 0 }),
    /Cantidad/,
  );
  assert.throws(
    () => x.run('purchaseIdea.save', { title: 'Cinta', estimatedCost: -1 }),
    /Costo estimado/,
  );
  assert.throws(
    () => x.run('purchaseIdea.save', { ideaId: 'no-existe', title: 'Cinta' }),
    /idea no existe/,
  );
});

test('asigna, cambia y quita el proveedor de una idea', () => {
  const x = setup();
  x.run('purchaseIdea.save', { title: 'Etiquetas térmicas' });
  const idea = x.state.purchaseIdeas[0];

  x.run('purchaseIdea.match', { ideaId: idea.id, supplierId: x.supplier.id });
  const matched = x.state.purchaseIdeas[0];
  assert.equal(matched.supplierId, x.supplier.id);
  assert.equal(matched.matchedAt, at);

  x.run('purchaseIdea.match', { ideaId: idea.id, supplierId: '' });
  assert.equal(x.state.purchaseIdeas[0].supplierId, undefined);
  assert.equal(x.state.purchaseIdeas[0].matchedAt, undefined);

  assert.throws(
    () => x.run('purchaseIdea.match', { ideaId: idea.id, supplierId: 'no-existe' }),
    /proveedor no existe/,
  );
  const archived = x.run('supplier.archive', { supplierId: x.supplier.id });
  assert.throws(
    () =>
      x.run('purchaseIdea.match', {
        ideaId: archived.purchaseIdeas[0].id,
        supplierId: archived.suppliers[0].id,
      }),
    /archivado/,
  );
});

test('elimina una idea y es idempotente por id de comando', () => {
  const x = setup();
  x.run('purchaseIdea.save', { title: 'Hilo encerado' });
  const idea = x.state.purchaseIdeas[0];
  x.run('purchaseIdea.remove', { ideaId: idea.id });
  assert.equal(x.state.purchaseIdeas.length, 0);
  assert.throws(() => x.run('purchaseIdea.remove', { ideaId: idea.id }), /idea no existe/);

  const id = 'idea-1';
  x.run('purchaseIdea.save', { title: 'Cajas', notes: 'Chicas' }, id);
  x.run('purchaseIdea.save', { title: 'Cajas', notes: 'Chicas' }, id);
  assert.equal(x.state.purchaseIdeas.length, 1);
});

test('normalizeShop agrega purchaseIdeas a documentos antiguos', () => {
  const legacy = { ...emptyShop() };
  delete legacy.purchaseIdeas;
  const normalized = normalizeShop(legacy);
  assert.deepEqual(normalized.purchaseIdeas, []);
});
