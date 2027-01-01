import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../app.js';
import { openDatabase } from '../db.js';

// A Supabase-like client whose token verification always fails. If any
// dashboard route still used auth middleware, requests without a token
// would be rejected with 401.
const rejectingSupabase = {
  auth: {
    getUser: async () => ({ data: null, error: new Error('no token') }),
  },
};

function setup(t, { seed = true } = {}) {
  const db = openDatabase(':memory:', { seed });
  t.after(() => db.close());
  return createApp(db, { serveStatic: false, supabase: rejectingSupabase });
}

const productPayload = {
  name: 'Public Test Product',
  description: 'A complete description for the public dashboard test.',
  category: 'Home',
  imageUrl: '/images/seed/lamp.jpg',
  costPrice: 10,
  salePrice: 20,
  quantity: 5,
};

test('dashboard read endpoints work without a token even when Supabase auth is configured', async (t) => {
  const app = setup(t);
  for (const path of ['/api/dashboard', '/api/orders', '/api/customers']) {
    const res = await request(app).get(path).expect(200);
    assert.ok(res.body);
  }
  const dashboard = await request(app).get('/api/dashboard').expect(200);
  assert.equal(dashboard.body.stats.totalProducts, 7);
  const customers = await request(app).get('/api/customers').expect(200);
  assert.equal(customers.body.customers.length, 5);
});

test('product mutations work without a token', async (t) => {
  const app = setup(t, { seed: false });
  const created = await request(app).post('/api/products').send(productPayload).expect(201);
  const id = created.body.product.id;
  assert.equal(created.body.product.name, productPayload.name);

  const updated = await request(app)
    .put(`/api/products/${id}`)
    .send({ ...productPayload, name: 'Updated Public Product', salePrice: 25 })
    .expect(200);
  assert.equal(updated.body.product.name, 'Updated Public Product');
  assert.equal(updated.body.product.salePrice, 25);

  await request(app).delete(`/api/products/${id}`).expect(204);
  const list = await request(app).get('/api/products').expect(200);
  assert.equal(list.body.products.length, 0);
});

test('order status updates work without a token', async (t) => {
  const app = setup(t);
  const orders = await request(app).get('/api/orders').expect(200);
  const placed = orders.body.orders.find((order) => order.status === 'placed');
  assert.ok(placed, 'expected a seeded placed order');

  const res = await request(app)
    .patch(`/api/orders/${placed.id}/status`)
    .send({ status: 'processing' })
    .expect(200);
  assert.equal(res.body.order.status, 'processing');
});

test('settings save and reset work without a token', async (t) => {
  const app = setup(t);
  const saved = await request(app)
    .put('/api/settings')
    .send({ storeName: 'Public Demo Store' })
    .expect(200);
  assert.equal(saved.body.settings.storeName, 'Public Demo Store');

  const reset = await request(app)
    .post('/api/settings/reset')
    .send({ confirm: 'DELETE' })
    .expect(200);
  assert.equal(reset.body.ok, true);
});

test('placing an order still requires a token when Supabase auth is configured', async (t) => {
  const app = setup(t);
  const res = await request(app).post('/api/orders').send({});
  assert.equal(res.status, 401);
  assert.match(res.body.error, /Sign in required/i);
});
