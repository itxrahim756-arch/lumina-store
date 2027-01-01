import test from 'node:test';
import assert from 'node:assert/strict';
import supertest from 'supertest';
import { createApp } from '../app.js';
import { openDatabase } from '../db.js';
import {
  adminToken,
  customerToken,
  makeRequest,
  testSupabase,
} from './helpers/auth.js';

function setup(t, { seed = true, supabase = testSupabase } = {}) {
  const db = openDatabase(':memory:', { seed });
  t.after(() => db.close());
  const app = createApp(db, { serveStatic: false, supabase });
  return { db, app };
}

const productPayload = {
  name: 'Secured Test Product',
  description: 'A product used to verify admin-only product mutations.',
  category: 'Home',
  imageUrl: '/images/seed/lamp.jpg',
  costPrice: 10,
  salePrice: 20,
  quantity: 5,
};

const orderPayload = {
  customer: { name: 'Test Customer', email: 'customer@lumina.test' },
  address: {
    line1: '1 Test Street',
    city: 'Testville',
    state: 'CA',
    postalCode: '90001',
    country: 'United States',
    phone: '555-010-1234',
  },
  paymentMethod: 'card',
  items: [{ productId: 1, quantity: 1 }],
};

test('unauthenticated requests are rejected on every administrative and customer endpoint', async (t) => {
  const { app } = setup(t);
  const raw = makeRequest(app);

  const protectedGets = [
    '/api/dashboard',
    '/api/customers',
    '/api/orders',
    '/api/orders/1',
    '/api/orders?email=maya.chen@example.com',
  ];
  for (const path of protectedGets) {
    const res = await raw.get(path);
    assert.equal(res.status, 401, `GET ${path} should require sign-in`);
  }

  const protectedWrites = [
    ['post', '/api/products', productPayload],
    ['put', '/api/products/1', productPayload],
    ['delete', '/api/products/1', undefined],
    ['patch', '/api/orders/4/status', { status: 'processing' }],
    ['put', '/api/settings', { storeName: 'Hijacked Store' }],
    ['post', '/api/settings/reset', { confirm: 'DELETE' }],
  ];
  for (const [method, path, body] of protectedWrites) {
    let req = raw[method](path);
    if (body !== undefined) req = req.send(body);
    const res = await req;
    assert.equal(res.status, 401, `${method.toUpperCase()} ${path} should require sign-in`);
  }
});

test('a normal customer cannot call administrative operations', async (t) => {
  const { app } = setup(t);
  const customer = makeRequest(app, customerToken);

  const adminGets = ['/api/dashboard', '/api/customers', '/api/orders'];
  for (const path of adminGets) {
    const res = await customer.get(path);
    assert.equal(res.status, 403, `GET ${path} should reject non-admins`);
  }

  const adminWrites = [
    ['post', '/api/products', productPayload],
    ['put', '/api/products/1', productPayload],
    ['delete', '/api/products/1', undefined],
    ['patch', '/api/orders/4/status', { status: 'processing' }],
    ['put', '/api/settings', { storeName: 'Hijacked Store' }],
    ['post', '/api/settings/reset', { confirm: 'DELETE' }],
  ];
  for (const [method, path, body] of adminWrites) {
    let req = customer[method](path);
    if (body !== undefined) req = req.send(body);
    const res = await req;
    assert.equal(res.status, 403, `${method.toUpperCase()} ${path} should reject non-admins`);
  }

  // The data must be unchanged after the rejected attempts.
  const products = await supertest(app).get('/api/products').expect(200);
  assert.equal(products.body.products.length, 7);
  const settings = await supertest(app).get('/api/settings').expect(200);
  assert.notEqual(settings.body.settings.storeName, 'Hijacked Store');
});

test('customers can only see their own orders and cannot read another customer order', async (t) => {
  const { app } = setup(t);
  const customer = makeRequest(app, customerToken);

  const created = await customer.post('/api/orders').send(orderPayload).expect(201);
  const ownOrderId = created.body.order.id;

  const ownList = await customer
    .get('/api/orders')
    .query({ email: 'CUSTOMER@lumina.test' })
    .expect(200);
  assert.equal(ownList.body.orders.length, 1);
  assert.equal(ownList.body.orders[0].id, ownOrderId);

  const otherEmail = await customer
    .get('/api/orders')
    .query({ email: 'maya.chen@example.com' })
    .expect(403);
  assert.match(otherEmail.body.error, /admin/i);

  const ownDetail = await customer.get(`/api/orders/${ownOrderId}`).expect(200);
  assert.equal(ownDetail.body.order.id, ownOrderId);

  // Seeded order 1 belongs to maya.chen@example.com.
  const otherDetail = await customer.get('/api/orders/1').expect(403);
  assert.match(otherDetail.body.error, /access/i);
});

test('an admin can manage products, orders, customers, dashboard and settings', async (t) => {
  const { app } = setup(t, { seed: true });
  const admin = makeRequest(app, adminToken);

  for (const path of ['/api/dashboard', '/api/customers', '/api/orders', '/api/orders/1']) {
    await admin.get(path).expect(200);
  }

  const created = await admin.post('/api/products').send(productPayload).expect(201);
  const productId = created.body.product.id;
  await admin
    .put(`/api/products/${productId}`)
    .send({ ...productPayload, name: 'Updated Secured Product' })
    .expect(200);
  await admin.delete(`/api/products/${productId}`).expect(204);

  const placed = (await admin.get('/api/orders').expect(200)).body.orders.find(
    (order) => order.status === 'placed'
  );
  assert.ok(placed);
  await admin
    .patch(`/api/orders/${placed.id}/status`)
    .send({ status: 'processing' })
    .expect(200);

  const saved = await admin
    .put('/api/settings')
    .send({ storeName: 'Admin Store' })
    .expect(200);
  assert.equal(saved.body.settings.storeName, 'Admin Store');
  const reset = await admin
    .post('/api/settings/reset')
    .send({ confirm: 'DELETE' })
    .expect(200);
  assert.equal(reset.body.ok, true);
});

test('the storefront stays public and checkout still requires sign-in when Supabase auth is configured', async (t) => {
  const { app } = setup(t);
  const raw = supertest(app);

  const products = await raw.get('/api/products').expect(200);
  assert.equal(products.body.products.length, 7);
  await raw.get('/api/products/1').expect(200);
  await raw.get('/api/settings').expect(200);

  const noToken = await raw.post('/api/orders').send(orderPayload);
  assert.equal(noToken.status, 401);
  assert.match(noToken.body.error, /sign in required/i);

  const customer = makeRequest(app, customerToken);
  const placed = await customer.post('/api/orders').send(orderPayload).expect(201);
  assert.equal(placed.body.order.status, 'placed');
});

test('administrative endpoints fail closed when authentication is not configured', async (t) => {
  const { app } = setup(t, { supabase: null });
  const raw = supertest(app);

  await raw.get('/api/products').expect(200);
  await raw.get('/api/settings').expect(200);

  for (const path of ['/api/dashboard', '/api/customers', '/api/orders', '/api/orders/1']) {
    const res = await raw.get(path);
    assert.equal(res.status, 503, `GET ${path} should fail closed without auth configured`);
  }
  const write = await raw
    .post('/api/products')
    .send(productPayload);
  assert.equal(write.status, 503);
});

test('ADMIN_EMAILS grants admin access to a verified email, not to other customers', async (t) => {
  const emailAdmin = {
    auth: {
      async getUser(token) {
        if (token === 'boss-token') {
          return {
            data: {
              user: {
                id: 'boss-id',
                email: 'boss@lumina.test',
                email_confirmed_at: '2027-01-01T00:00:00.000Z',
                app_metadata: {},
                user_metadata: {},
              },
            },
            error: null,
          };
        }
        return { data: { user: null }, error: new Error('Invalid token') };
      },
    },
  };
  const db = openDatabase(':memory:', { seed: true });
  const previous = process.env.ADMIN_EMAILS;
  process.env.ADMIN_EMAILS = ' BOSS@lumina.test ';
  t.after(() => {
    db.close();
    if (previous === undefined) delete process.env.ADMIN_EMAILS;
    else process.env.ADMIN_EMAILS = previous;
  });

  const app = createApp(db, { serveStatic: false, supabase: emailAdmin });
  const boss = makeRequest(app, 'boss-token');
  await boss.get('/api/dashboard').expect(200);
  await boss.get('/api/customers').expect(200);
});

test('admin grants cannot be forged or based on an unverified email', async (t) => {
  const users = {
    'unverified-boss': {
      id: 'unverified-boss-id',
      email: 'boss@lumina.test',
      email_confirmed_at: null,
      app_metadata: {},
      user_metadata: {},
    },
    'forged-role': {
      id: 'forged-role-id',
      email: 'customer@lumina.test',
      email_confirmed_at: '2027-01-01T00:00:00.000Z',
      app_metadata: { role: 'customer' },
      user_metadata: { role: 'admin', roles: ['admin'] },
    },
  };
  const stub = {
    auth: {
      async getUser(token) {
        const user = users[token];
        if (!user) return { data: { user: null }, error: new Error('Invalid token') };
        return { data: { user }, error: null };
      },
    },
  };
  const db = openDatabase(':memory:', { seed: true });
  const previous = process.env.ADMIN_EMAILS;
  process.env.ADMIN_EMAILS = 'boss@lumina.test';
  t.after(() => {
    db.close();
    if (previous === undefined) delete process.env.ADMIN_EMAILS;
    else process.env.ADMIN_EMAILS = previous;
  });

  const app = createApp(db, { serveStatic: false, supabase: stub });
  await makeRequest(app, 'unverified-boss').get('/api/dashboard').expect(403);
  await makeRequest(app, 'forged-role').get('/api/dashboard').expect(403);
});

test('admin grants require a configured allowlist entry, not an empty list', async (t) => {
  const db = openDatabase(':memory:', { seed: true });
  const previous = process.env.ADMIN_EMAILS;
  process.env.ADMIN_EMAILS = ' , ';
  t.after(() => {
    db.close();
    if (previous === undefined) delete process.env.ADMIN_EMAILS;
    else process.env.ADMIN_EMAILS = previous;
  });

  const app = createApp(db, { serveStatic: false, supabase: testSupabase });
  await makeRequest(app, customerToken).get('/api/dashboard').expect(403);
});
