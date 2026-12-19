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

test('GET /v1/shop exige Bearer', async (t) => {
  const instance = await app();
  t.after(() => instance.close());
  const response = await instance.inject({ method: 'GET', url: '/v1/shop' });
  assert.equal(response.statusCode, 401);
  assert.match(JSON.parse(response.body).error, /Inicia sesión|sesión/i);
});

test('POST /v1/shop/commands exige Bearer', async (t) => {
  const instance = await app();
  t.after(() => instance.close());
  const response = await instance.inject({
    method: 'POST',
    url: '/v1/shop/commands',
    headers: { 'content-type': 'application/json' },
    payload: { id: 'x', kind: 'client.save', payload: { name: 'Ana' } },
  });
  assert.equal(response.statusCode, 401);
});

test('POST /v1/assistant/post-review exige Bearer', async (t) => {
  const instance = await app();
  t.after(() => instance.close());
  const response = await instance.inject({
    method: 'POST',
    url: '/v1/assistant/post-review',
    headers: { 'content-type': 'application/json', 'x-llm-key': 'sk-test' },
    payload: {
      provider: 'deepseek',
      model: 'deepseek-flash',
      text: 'Llegaron bolsas nuevas',
      date: '2026-12-20',
    },
  });
  assert.equal(response.statusCode, 401);
});

test('POST /v1/assistant/chat exige Bearer', async (t) => {
  const instance = await app();
  t.after(() => instance.close());
  const response = await instance.inject({
    method: 'POST',
    url: '/v1/assistant/chat',
    headers: { 'content-type': 'application/json', 'x-llm-key': 'sk-test' },
    payload: {
      provider: 'openai',
      model: 'gpt-4.1-mini',
      messages: [{ role: 'user', content: 'hola' }],
    },
  });
  assert.equal(response.statusCode, 401);
});
