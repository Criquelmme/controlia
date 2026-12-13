import test from 'node:test';
import assert from 'node:assert/strict';
import { Test } from '@nestjs/testing';
import { FastifyAdapter } from '@nestjs/platform-fastify';
import { ServiceUnavailableException } from '@nestjs/common';
import { AppModule } from '../dist/app.module.js';
import { ApiExceptionFilter } from '../dist/common/api-exception.filter.js';
import { ShopStoreService } from '../dist/shop/shop-store.service.js';
import { ShopService } from '../dist/shop/shop.service.js';
import { ShopController } from '../dist/shop/shop.controller.js';

async function app() {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const instance = moduleRef.createNestApplication(new FastifyAdapter());
  instance.useGlobalFilters(new ApiExceptionFilter());
  await instance.init();
  await instance.getHttpAdapter().getInstance().ready();
  return instance;
}

/**
 * Cliente Supabase falso: registra las consultas y responde lo que se le pida.
 * Solo cubre el encadenado que usa ShopStoreService.resetShop:
 * `from(tabla).delete().eq('owner', owner)`.
 */
function fakeSupabase(results = {}) {
  const calls = [];
  return {
    calls,
    adminClient: {
      from(table) {
        return {
          delete() {
            return {
              async eq(column, value) {
                calls.push({ table, column, value });
                return { error: results[table] ?? null };
              },
            };
          },
        };
      },
    },
  };
}

test('POST /v1/shop/reset exige Bearer', async (t) => {
  const instance = await app();
  t.after(() => instance.close());
  const response = await instance.inject({ method: 'POST', url: '/v1/shop/reset' });
  assert.equal(response.statusCode, 401);
});

test('rechaza el reset con un token inválido', async (t) => {
  const instance = await app();
  t.after(() => instance.close());
  const response = await instance.inject({
    method: 'POST',
    url: '/v1/shop/reset',
    headers: { authorization: 'Bearer token-invalido' },
  });
  assert.equal(response.statusCode, 401);
});

test('resetShop borra la tienda y las fotos del owner', async () => {
  const supabase = fakeSupabase();
  const store = new ShopStoreService(supabase);

  await store.resetShop('owner-123');

  assert.deepEqual(supabase.calls, [
    { table: 'shops', column: 'owner', value: 'owner-123' },
    { table: 'photos', column: 'owner', value: 'owner-123' },
  ]);
});

test('resetShop no toca las fotos si falla el borrado de la tienda', async () => {
  const supabase = fakeSupabase({ shops: { code: '500', message: 'boom' } });
  const store = new ShopStoreService(supabase);

  await assert.rejects(
    () => store.resetShop('owner-123'),
    (error) =>
      error instanceof ServiceUnavailableException &&
      /tienda del servidor/i.test(error.message),
  );
  assert.deepEqual(
    supabase.calls.map((call) => call.table),
    ['shops'],
  );
});

test('resetShop informa cuando fallan las fotos', async () => {
  const supabase = fakeSupabase({ photos: { code: '500', message: 'boom' } });
  const store = new ShopStoreService(supabase);

  await assert.rejects(
    () => store.resetShop('owner-123'),
    (error) =>
      error instanceof ServiceUnavailableException && /fotos del servidor/i.test(error.message),
  );
});

test('ShopService.reset delega en el store y confirma con ok', async () => {
  const owners = [];
  const store = { resetShop: async (owner) => owners.push(owner) };
  const service = new ShopService(store);

  const result = await service.reset('owner-abc');

  assert.deepEqual(result, { ok: true });
  assert.deepEqual(owners, ['owner-abc']);
});

test('el controlador usa el shopOwnerId del token, no un id del cuerpo', async () => {
  const owners = [];
  const controller = new ShopController({
    reset: async (owner) => {
      owners.push(owner);
      return { ok: true };
    },
  });

  const result = await controller.reset({ shopOwnerId: 'dueno-real', userId: 'colaborador' });

  assert.deepEqual(result, { ok: true });
  assert.deepEqual(owners, ['dueno-real']);
});
