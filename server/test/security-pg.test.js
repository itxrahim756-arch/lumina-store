import test from 'node:test';
import assert from 'node:assert/strict';
import { createPgApp } from '../app-pg.js';
import {
  adminToken,
  customerToken,
  makeRequest,
  testSupabase,
} from './helpers/auth.js';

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

function makeApp(supabase = testSupabase) {
  return createPgApp(fakePool, { supabase });
}

const productPayload = {
  name: 'Secured PG Product',
  description: 'A product used to verify admin-only product mutations.',
  category: 'Home',
  imageUrl: '/images/seed/lamp.jpg',
  costPrice: 10,
  salePrice: 20,
  quantity: 5,
};

test('Postgres admin and customer APIs reject unauthenticated requests', async () => {
  const raw = makeRequest(makeApp());

  for (const path of [
    '/api/dashboard',
    '/api/customers',
    '/api/orders',
    '/api/orders?email=maya.chen@example.com',
  ]) {
    const res = await raw.get(path);
    assert.equal(res.status, 401, `GET ${path}`);
  }

  const writes = [
    ['post', '/api/products', productPayload],
    ['put', '/api/products/1', productPayload],
    ['delete', '/api/products/1', undefined],
    ['patch', '/api/orders/4/status', { status: 'processing' }],
    ['put', '/api/settings', { storeName: 'Hijacked' }],
    ['post', '/api/settings/reset', { confirm: 'DELETE' }],
  ];
  for (const [method, path, body] of writes) {
    let req = raw[method](path);
    if (body !== undefined) req = req.send(body);
    const res = await req;
    assert.equal(res.status, 401, `${method.toUpperCase()} ${path}`);
  }
});

test('Postgres normal customers cannot call administrative operations', async () => {
  const customer = makeRequest(makeApp(), customerToken);

  for (const path of ['/api/dashboard', '/api/customers', '/api/orders']) {
    const res = await customer.get(path);
    assert.equal(res.status, 403, `GET ${path}`);
  }

  const writes = [
    ['post', '/api/products', productPayload],
    ['put', '/api/products/1', productPayload],
    ['delete', '/api/products/1', undefined],
    ['patch', '/api/orders/4/status', { status: 'processing' }],
    ['put', '/api/settings', { storeName: 'Hijacked' }],
    ['post', '/api/settings/reset', { confirm: 'DELETE' }],
  ];
  for (const [method, path, body] of writes) {
    let req = customer[method](path);
    if (body !== undefined) req = req.send(body);
    const res = await req;
    assert.equal(res.status, 403, `${method.toUpperCase()} ${path}`);
  }

  const otherEmail = await customer
    .get('/api/orders')
    .query({ email: 'maya.chen@example.com' });
  assert.equal(otherEmail.status, 403);
});

test('Postgres order detail is limited to the owner or an admin', async () => {
  const orderRow = {
    id: 7,
    customer_name: 'Test Customer',
    customer_email: 'customer@lumina.test',
    phone: '555-0100',
    address_line1: '1 Test St',
    address_line2: null,
    city: 'Testville',
    state: 'CA',
    postal_code: '90001',
    country: 'United States',
    payment_method: 'card',
    payment_status: 'paid',
    subtotal: 20,
    shipping: 6.99,
    total: 26.99,
    status: 'placed',
    created_at: '2027-01-01T00:00:00.000Z',
    updated_at: '2027-01-01T00:00:00.000Z',
  };
  const pool = {
    async query(sql) {
      if (/skip_seed/.test(sql)) return { rows: [{ value: 'true' }] };
      if (/COUNT\(\*\)/.test(sql)) return { rows: [{ count: 0 }] };
      if (/SELECT \* FROM orders WHERE id = \$1/.test(sql)) return { rows: [orderRow] };
      if (/FROM order_items/.test(sql)) return { rows: [] };
      if (/FROM order_events/.test(sql)) return { rows: [] };
      return { rows: [] };
    },
    async connect() {
      throw new Error('connect should not be called');
    },
    async end() {},
  };
  const app = createPgApp(pool, { supabase: testSupabase });
  const customer = makeRequest(app, customerToken);

  const own = await customer.get('/api/orders/7');
  assert.equal(own.status, 200);
  assert.equal(own.body.order.id, 7);

  // A different customer token must not read the same order.
  const other = await makeRequest(app, 'test-other-token').get('/api/orders/7');
  assert.equal(other.status, 403);
  const anonymous = await makeRequest(app).get('/api/orders/7');
  assert.equal(anonymous.status, 401);
});

test('Postgres admin reads stay available and the storefront stays public', async () => {
  const app = makeApp();
  const admin = makeRequest(app, adminToken);
  const raw = makeRequest(app);

  for (const path of ['/api/dashboard', '/api/orders', '/api/customers', '/api/settings/']) {
    const res = await admin.get(path);
    assert.equal(res.status, 200, `admin GET ${path}`);
  }
  await raw.get('/api/products').expect(200);
  await raw.get('/api/settings').expect(200);

  const noToken = await raw.post('/api/orders').send({});
  assert.equal(noToken.status, 401);
  assert.match(noToken.body.error, /sign in required/i);
});

test('Postgres administrative endpoints fail closed when authentication is not configured', async () => {
  const raw = makeRequest(makeApp(null));
  for (const path of ['/api/dashboard', '/api/customers', '/api/orders', '/api/orders/1']) {
    const res = await raw.get(path);
    assert.equal(res.status, 503, `GET ${path}`);
  }
  await raw.get('/api/products').expect(200);
});
