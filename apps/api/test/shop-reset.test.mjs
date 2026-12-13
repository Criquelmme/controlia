import test from 'node:test';
import assert from 'node:assert/strict';
import { Test } from '@nestjs/testing';
import { FastifyAdapter } from '@nestjs/platform-fastify';
import { AppModule } from '../dist/app.module.js';
import { ApiExceptionFilter } from '../dist/common/api-exception.filter.js';

async function app() {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const instance = moduleRef.createNestApplication(new FastifyAdapter());
  instance.useGlobalFilters(new ApiExceptionFilter());
  await instance.init();
  await instance.getHttpAdapter().getInstance().ready();
  return instance;
}

test('POST /v1/shop/reset exige Bearer', async (t) => {
  const instance = await app();
  t.after(() => instance.close());
  const response = await instance.inject({ method: 'POST', url: '/v1/shop/reset' });
  assert.equal(response.statusCode, 401);
});
