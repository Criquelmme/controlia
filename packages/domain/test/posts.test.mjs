import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyCommand,
  emptyShop,
  normalizeShop,
  orderedPosts,
} from '../src/index.ts';

const at = '2026-12-16T10:00:00.000Z';
const IMAGE = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAA==';

function setup() {
  let state = emptyShop();
  function run(kind, payload = {}, id = crypto.randomUUID(), when = at) {
    state = applyCommand(state, { kind, payload, id }, when);
    return state;
  }
  return { run, get state() { return state; } };
}

test('crea una publicación con imagen base64, texto y fecha', () => {
  const x = setup();
  x.run('post.save', {
    text: 'Llegaron las bolsas kraft 🛍️',
    image: IMAGE,
    date: '2026-12-20',
  });
  const post = x.state.posts[0];
  assert.ok(post.id);
  assert.equal(post.text, 'Llegaron las bolsas kraft 🛍️');
  assert.equal(post.image, IMAGE);
  assert.equal(post.date, '2026-12-20');
  assert.equal(post.position, 1);
  assert.equal(post.createdAt, at);
  assert.equal(post.ai, undefined);
});

test('valida contenido, fecha e imagen base64', () => {
  const x = setup();
  assert.throws(() => x.run('post.save', { date: '2026-12-20' }), /texto o agrega una imagen/);
  assert.throws(
    () => x.run('post.save', { text: 'Hola', date: '2026-02-30' }),
    /fecha no es válida/,
  );
  assert.throws(
    () => x.run('post.save', { text: 'Hola', date: '2026-12-20', image: 'https://x.cl/a.jpg' }),
    /data URL base64/,
  );
  assert.throws(
    () =>
      x.run('post.save', {
        text: 'Hola',
        date: '2026-12-20',
        image: 'data:image/gif;base64,AAAA',
      }),
    /data URL base64/,
  );
  assert.equal(x.state.posts.length, 0);

  // Solo imagen también es válida.
  x.run('post.save', { date: '2026-12-21', image: IMAGE });
  assert.equal(x.state.posts[0].text, '');
  assert.equal(x.state.posts[0].image, IMAGE);
});

test('ordena por fecha y posición manual, y permite mover dentro del mismo día', () => {
  const x = setup();
  x.run('post.save', { text: 'Domingo', date: '2026-12-21' });
  x.run('post.save', { text: 'Lunes A', date: '2026-12-22' });
  x.run('post.save', { text: 'Lunes B', date: '2026-12-22' });
  x.run('post.save', { text: 'Sábado', date: '2026-12-20' });

  assert.deepEqual(
    orderedPosts(x.state).map((post) => post.text),
    ['Sábado', 'Domingo', 'Lunes A', 'Lunes B'],
  );

  const lunesB = x.state.posts.find((post) => post.text === 'Lunes B');
  x.run('post.move', { postId: lunesB.id, direction: 'up' });
  assert.deepEqual(
    orderedPosts(x.state).map((post) => post.text),
    ['Sábado', 'Domingo', 'Lunes B', 'Lunes A'],
  );
  assert.deepEqual(
    orderedPosts(x.state)
      .filter((post) => post.date === '2026-12-22')
      .map((post) => post.position),
    [1, 2],
  );

  // Ya está en el tope del grupo: no cruza a otro día.
  const sábado = x.state.posts.find((post) => post.text === 'Sábado');
  assert.throws(
    () => x.run('post.move', { postId: sábado.id, direction: 'up' }),
    /otra publicación/,
  );
  // Domingo es el único de su día.
  const domingo = x.state.posts.find((post) => post.text === 'Domingo');
  assert.throws(
    () => x.run('post.move', { postId: domingo.id, direction: 'down' }),
    /otra publicación/,
  );
  assert.throws(
    () => x.run('post.move', { postId: sábado.id, direction: 'left' }),
    /Dirección/,
  );
});

test('al cambiar la fecha la publicación pasa al final de su nuevo día', () => {
  const x = setup();
  x.run('post.save', { text: 'A', date: '2026-12-22' });
  x.run('post.save', { text: 'B', date: '2026-12-22' });
  x.run('post.save', { text: 'C', date: '2026-12-23' });
  const c = x.state.posts.find((post) => post.text === 'C');

  x.run(
    'post.save',
    { postId: c.id, text: 'C editada', date: '2026-12-22', image: IMAGE },
    crypto.randomUUID(),
    '2026-12-17T09:00:00.000Z',
  );
  assert.deepEqual(
    orderedPosts(x.state).map((post) => post.text),
    ['A', 'B', 'C editada'],
  );
  const edited = x.state.posts.find((post) => post.id === c.id);
  assert.equal(edited.position, 3);
  assert.equal(edited.image, IMAGE);
  assert.equal(edited.createdAt, at);
  assert.equal(edited.updatedAt, '2026-12-17T09:00:00.000Z');

  // Quitar imagen y sugerencia de IA al guardar sin esos campos.
  x.run('post.save', {
    postId: c.id,
    text: 'C editada',
    date: '2026-12-22',
  });
  const cleared = x.state.posts.find((post) => post.id === c.id);
  assert.equal(cleared.image, undefined);
});

test('guarda y valida recomendaciones de IA', () => {
  const x = setup();
  x.run('post.save', {
    text: 'Oferta de verano',
    date: '2026-12-20',
    ai: {
      at: '2026-12-16T12:00:00.000Z',
      summary: 'Buen texto, falta llamada a la acción.',
      textSuggestion: 'Oferta de verano: ven por la tuya hoy.',
      improvements: ['Muestra el producto en uso.', 'Agrega un llamado a la acción claro.'],
      hashtags: ['#verano', '#tienda'],
      imageFeedback: 'La luz es baja.',
      recommendedDate: '2026-12-21',
      orderAdvice: 'Publícala antes del mediodía.',
      warnings: ['No menciona precios.'],
      confidence: 'high',
    },
  });
  const ai = x.state.posts[0].ai;
  assert.equal(ai.at, '2026-12-16T12:00:00.000Z');
  assert.equal(ai.confidence, 'high');
  assert.deepEqual(ai.hashtags, ['#verano', '#tienda']);
  assert.deepEqual(ai.improvements, [
    'Muestra el producto en uso.',
    'Agrega un llamado a la acción claro.',
  ]);
  assert.equal(ai.recommendedDate, '2026-12-21');

  assert.throws(
    () => x.run('post.save', { text: 'X', date: '2026-12-20', ai: 'malo' }),
    /Sugerencia de IA inválida/,
  );
  assert.throws(
    () =>
      x.run('post.save', {
        text: 'X',
        date: '2026-12-20',
        ai: { recommendedDate: '21-12-2026' },
      }),
    /fecha no es válida/,
  );
  const fallback = x.run('post.save', {
    text: 'Y',
    date: '2026-12-20',
    ai: {},
  });
  const saved = fallback.posts[fallback.posts.length - 1];
  assert.equal(saved.ai.confidence, 'medium');
  assert.equal(saved.ai.at, at);
});

test('elimina una publicación y reenumera el día; es idempotente', () => {
  const x = setup();
  x.run('post.save', { text: 'A', date: '2026-12-22' });
  x.run('post.save', { text: 'B', date: '2026-12-22' });
  x.run('post.save', { text: 'C', date: '2026-12-22' });
  const b = x.state.posts.find((post) => post.text === 'B');
  x.run('post.remove', { postId: b.id });
  assert.deepEqual(
    orderedPosts(x.state).map((post) => [post.text, post.position]),
    [['A', 1], ['C', 2]],
  );
  assert.throws(() => x.run('post.remove', { postId: b.id }), /no existe/);

  const opId = 'post-op-1';
  x.run('post.save', { text: 'D', date: '2026-12-24' }, opId);
  x.run('post.save', { text: 'D', date: '2026-12-24' }, opId);
  assert.equal(x.state.posts.filter((post) => post.text === 'D').length, 1);
});

test('normalizeShop agrega posts a documentos antiguos', () => {
  const legacy = { ...emptyShop() };
  delete legacy.posts;
  const normalized = normalizeShop(legacy);
  assert.deepEqual(normalized.posts, []);
  assert.deepEqual(orderedPosts(normalized), []);
});
