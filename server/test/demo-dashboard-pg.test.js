import test from 'node:test';
import assert from 'node:assert/strict';
import { createPgApp } from '../app-pg.js';
import { adminToken, customerToken, makeRequest, testSupabase } from './helpers/auth.js';

// Fake pool that would return a secret real order if the demo endpoint read from it.
const fakePool = {
  async query(sql) {
    if (/skip_seed/.test(sql)) return { rows: [{ value: 'true' }] };
    if (/COUNT\(\*\)/.test(sql)) return { rows: [{ count: 0 }] };
    if (/FROM orders/.test(sql)) {
      return {
        rows: [
          {
            id: 1,
            customer_name: 'Private Person',
            customer_email: 'private.pg@customer.test',
            phone: '555-0000',
            address_line1: '1 Secret St',
            address_line2: '',
            city: 'Nowhere',
            state: 'CA',
            postal_code: '90001',
            country: 'United States',
            payment_method: 'card',
            payment_status: 'paid',
            subtotal: 10,
            shipping: 6.99,
            total: 16.99,
            status: 'delivered',
            created_at: '2027-01-01T00:00:00.000Z',
            updated_at: '2027-01-01T00:00:00.000Z',
          },
        ],
      };
    }
    return { rows: [] };
  },
  async connect() {
    throw new Error('connect should not be called');
  },
  async end() {},
};

function makeApp(supabase = testSupabase) {
  return createPgApp(fakePool, { supabase });
}

test('Vercel/Postgres demo dashboard never queries the database', async () => {
  let queries = 0;
  const unreachablePool = {
    async query() {
      queries += 1;
      throw new Error('database should not be touched by the demo endpoint');
    },
    async connect() {
      queries += 1;
      throw new Error('database should not be touched by the demo endpoint');
    },
    async end() {},
  };
  const app = createPgApp(unreachablePool, { supabase: null });
  const res = await makeRequest(app).get('/api/demo/dashboard');

  assert.equal(res.status, 200);
  assert.equal(res.body.demo, true);
  assert.equal(queries, 0);
});

test('Vercel/Postgres API serves the public demo dashboard without sign-in', async () => {
  const app = makeApp();
  const res = await makeRequest(app).get('/api/demo/dashboard');

  assert.equal(res.status, 200);
  assert.equal(res.body.demo, true);
  assert.ok(res.body.dashboard.stats.totalOrders > 0);
  assert.ok(res.body.products.length > 0);
  assert.ok(res.body.orders.length > 0);
  assert.ok(res.body.customers.customers.length > 0);
  const serialized = JSON.stringify(res.body);
  assert.ok(!serialized.includes('private.pg@customer.test'));
  for (const order of res.body.orders) {
    assert.match(order.code, /^DEMO-/);
    assert.match(order.customer.email, /@demo\.lumina\.example$/);
  }
});

test('Vercel/Postgres demo dashboard works when auth is not configured, and admin APIs stay locked', async () => {
  const app = makeApp(null);
  await makeRequest(app).get('/api/demo/dashboard').expect(200);

  for (const path of ['/api/dashboard', '/api/customers', '/api/orders']) {
    await makeRequest(app).get(path).expect(503);
  }
});

test('Vercel/Postgres admin routes remain protected alongside the public demo endpoint', async () => {
  const app = makeApp();
  const raw = makeRequest(app);
  const customer = makeRequest(app, customerToken);
  const admin = makeRequest(app, adminToken);

  await raw.get('/api/demo/dashboard').expect(200);

  for (const path of ['/api/dashboard', '/api/customers', '/api/orders']) {
    await raw.get(path).expect(401);
    await customer.get(path).expect(403);
  }
  await raw.post('/api/products').send({}).expect(401);
  await raw.patch('/api/orders/4/status').send({ status: 'processing' }).expect(401);
  await raw.put('/api/settings').send({ storeName: 'Hijacked' }).expect(401);
  await raw.post('/api/settings/reset').send({ confirm: 'DELETE' }).expect(401);

  // Admin access still works.
  await admin.get('/api/dashboard').expect(200);
  await admin.get('/api/customers').expect(200);
});
