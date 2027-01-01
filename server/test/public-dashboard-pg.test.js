import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createPgApp } from '../app-pg.js';

const rejectingSupabase = {
  auth: {
    getUser: async () => ({ data: null, error: new Error('no token') }),
  },
};

const fakePool = {
  async query(sql) {
    if (/skip_seed/.test(sql)) return { rows: [{ value: 'true' }] };
    if (/COUNT\(\*\)/.test(sql)) return { rows: [{ count: 0 }] };
    return { rows: [] };
  },
  async connect() {
    throw new Error('connect should not be called');
  },
  async end() {},
};

test('Postgres dashboard read endpoints work without a token even when Supabase auth is configured', async () => {
  const app = createPgApp(fakePool, { supabase: rejectingSupabase });
  for (const path of ['/api/dashboard', '/api/orders', '/api/customers', '/api/settings']) {
    const res = await request(app).get(path).expect(200);
    assert.ok(res.body);
  }
});

test('Postgres order creation still requires a token when Supabase auth is configured', async () => {
  const app = createPgApp(fakePool, { supabase: rejectingSupabase });
  const res = await request(app).post('/api/orders').send({});
  assert.equal(res.status, 401);
  assert.match(res.body.error, /Sign in required/i);
});
