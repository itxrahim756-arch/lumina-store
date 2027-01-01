import test from 'node:test';
import assert from 'node:assert/strict';
import { adminRequest as request, testSupabase } from './helpers/auth.js';
import { createApp } from '../app.js';
import { DEFAULT_SETTINGS } from '../constants.js';
import { openDatabase } from '../db.js';
import { seedDatabase } from '../seed.js';

function setup(t, { seed = false } = {}) {
  const db = openDatabase(':memory:', { seed });
  t.after(() => db.close());
  return { db, app: createApp(db, { serveStatic: false, supabase: testSupabase }) };
}

test('GET /api/settings returns the default store settings and defaults', async (t) => {
  const { app } = setup(t);
  const res = await request(app).get('/api/settings').expect(200);
  assert.deepEqual(res.body.settings, DEFAULT_SETTINGS);
  assert.deepEqual(res.body.defaults, DEFAULT_SETTINGS);
});

test('PUT /api/settings updates, normalises and persists settings', async (t) => {
  const { app } = setup(t);
  const res = await request(app)
    .put('/api/settings')
    .send({
      storeName: '  Northstar Supply  ',
      tagline: '  Made for everyday adventures.  ',
      supportEmail: ' help@northstar.example ',
      announcement: '  Free returns this week  ',
      freeShippingThreshold: 50.555,
      shippingFee: 4.5,
      lowStockThreshold: 8,
    })
    .expect(200);

  assert.deepEqual(res.body.settings, {
    storeName: 'Northstar Supply',
    tagline: 'Made for everyday adventures.',
    supportEmail: 'help@northstar.example',
    announcement: 'Free returns this week',
    freeShippingThreshold: 50.56,
    shippingFee: 4.5,
    lowStockThreshold: 8,
  });

  const again = await request(app).get('/api/settings').expect(200);
  assert.deepEqual(again.body.settings, res.body.settings);
});

test('PUT /api/settings is partial and keeps unspecified values', async (t) => {
  const { app } = setup(t);
  const res = await request(app)
    .put('/api/settings')
    .send({ lowStockThreshold: 10 })
    .expect(200);
  assert.equal(res.body.settings.lowStockThreshold, 10);
  assert.equal(res.body.settings.storeName, 'Lumina');
  assert.equal(res.body.settings.freeShippingThreshold, 75);
});

test('PUT /api/settings rejects invalid values with clear errors', async (t) => {
  const { app } = setup(t);
  const cases = [
    [{ storeName: 'x' }, /Store name/],
    [{ supportEmail: 'not-an-email' }, /support email/i],
    [{ freeShippingThreshold: -1 }, /Free shipping threshold/],
    [{ shippingFee: 5000 }, /Shipping fee/],
    [{ lowStockThreshold: 2.5 }, /Low stock threshold/],
    [{ freeShippingThreshold: 'abc' }, /Free shipping threshold/],
    [{ unknownKey: 1 }, /Unknown setting/],
  ];
  for (const [body, pattern] of cases) {
    const res = await request(app).put('/api/settings').send(body).expect(400);
    assert.match(res.body.error, pattern);
  }
  const malformed = await request(app).put('/api/settings').send([]).expect(400);
  assert.match(malformed.body.error, /JSON object/);
});

test('shipping settings apply to new orders', async (t) => {
  const { app } = setup(t);
  const product = await request(app)
    .post('/api/products')
    .send({
      name: 'Settings Test Mug',
      description: 'A mug used to verify configurable shipping rules.',
      category: 'Home',
      imageUrl: '/images/seed/coffee.jpg',
      costPrice: 5,
      salePrice: 30,
      quantity: 10,
    })
    .expect(201);
  const productId = product.body.product.id;
  const payload = (quantity) => ({
    customer: { name: 'Settings Buyer', email: 'settings@example.com' },
    address: {
      line1: '1 Config Way',
      city: 'Austin',
      state: 'TX',
      postalCode: '78701',
      country: 'United States',
      phone: '555-010-1234',
    },
    paymentMethod: 'card',
    items: [{ productId, quantity }],
  });

  await request(app)
    .put('/api/settings')
    .send({ freeShippingThreshold: 50, shippingFee: 9.99 })
    .expect(200);

  const below = await request(app).post('/api/orders').send(payload(1)).expect(201);
  assert.equal(below.body.order.subtotal, 30);
  assert.equal(below.body.order.shipping, 9.99);
  assert.equal(below.body.order.total, 39.99);

  const above = await request(app).post('/api/orders').send(payload(2)).expect(201);
  assert.equal(above.body.order.subtotal, 60);
  assert.equal(above.body.order.shipping, 0);
  assert.equal(above.body.order.total, 60);
});

test('low stock threshold setting drives dashboard stock alerts', async (t) => {
  const { app } = setup(t, { seed: true });

  const before = await request(app).get('/api/dashboard').expect(200);
  assert.equal(before.body.thresholds.lowStockThreshold, 5);
  assert.equal(before.body.stats.lowStockCount, 2);

  await request(app).put('/api/settings').send({ lowStockThreshold: 10 }).expect(200);

  const after = await request(app).get('/api/dashboard').expect(200);
  assert.equal(after.body.thresholds.lowStockThreshold, 10);
  assert.equal(after.body.stats.lowStockCount, 3);
  assert.ok(after.body.lowStock.every((product) => product.quantity <= 10));
  assert.deepEqual(
    after.body.lowStock.map((product) => product.quantity),
    [3, 4, 9]
  );
});

test('POST /api/settings/reset rejects requests without exact DELETE confirmation', async (t) => {
  const { app } = setup(t, { seed: true });
  await request(app).post('/api/settings/reset').send({}).expect(400);
  await request(app).post('/api/settings/reset').send({ confirm: 'delete' }).expect(400);
  const products = await request(app).get('/api/products').expect(200);
  assert.ok(products.body.products.length > 0);
});

test('POST /api/settings/reset wipes all data, resets IDs, and prevents re-seeding', async (t) => {
  const { db, app } = setup(t, { seed: true });

  await request(app)
    .put('/api/settings')
    .send({ storeName: 'Custom Store', lowStockThreshold: 12 })
    .expect(200);

  const resetRes = await request(app)
    .post('/api/settings/reset')
    .send({ confirm: 'DELETE' })
    .expect(200);

  assert.equal(resetRes.body.ok, true);
  assert.deepEqual(resetRes.body.settings, DEFAULT_SETTINGS);

  const [products, orders, customers, settings] = await Promise.all([
    request(app).get('/api/products').expect(200),
    request(app).get('/api/orders').expect(200),
    request(app).get('/api/customers').expect(200),
    request(app).get('/api/settings').expect(200),
  ]);
  assert.equal(products.body.products.length, 0);
  assert.equal(orders.body.orders.length, 0);
  assert.equal(customers.body.customers.length, 0);
  assert.deepEqual(settings.body.settings, DEFAULT_SETTINGS);

  // Calling seedDatabase again simulates a server restart — must remain empty.
  seedDatabase(db);
  const afterRestart = await request(app).get('/api/products').expect(200);
  assert.equal(afterRestart.body.products.length, 0);

  // First new product starts fresh at ID 1, and first new order gets ORD-0001.
  const createdProduct = await request(app)
    .post('/api/products')
    .send({
      name: 'Client First Product',
      description: 'First product added after resetting the demo store.',
      category: 'General',
      imageUrl: '',
      costPrice: 10,
      salePrice: 25,
      quantity: 5,
    })
    .expect(201);
  assert.equal(createdProduct.body.product.id, 1);

  const createdOrder = await request(app)
    .post('/api/orders')
    .send({
      customer: { name: 'Client Customer', email: 'client@example.com' },
      address: {
        line1: '10 Main St',
        city: 'Denver',
        state: 'CO',
        postalCode: '80202',
        country: 'United States',
        phone: '555-019-9999',
      },
      paymentMethod: 'cod',
      items: [{ productId: 1, quantity: 1 }],
    })
    .expect(201);
  assert.equal(createdOrder.body.order.id, 1);
  assert.equal(createdOrder.body.order.code, 'ORD-0001');
});
