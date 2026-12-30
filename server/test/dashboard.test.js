import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../app.js';
import { openDatabase } from '../db.js';

function setup(t, { seed = false } = {}) {
  const db = openDatabase(':memory:', { seed });
  t.after(() => db.close());
  return { db, app: createApp(db, { serveStatic: false }) };
}

const closeTo = (actual, expected) =>
  assert.ok(
    Math.abs(actual - expected) < 0.005,
    `expected ${actual} to be within 0.005 of ${expected}`
  );

test('GET /api/dashboard summarises seeded revenue, profit, orders and stock', async (t) => {
  const { app } = setup(t, { seed: true });

  const res = await request(app).get('/api/dashboard').expect(200);
  const { stats } = res.body;

  assert.deepEqual(stats, {
    totalRevenue: 501.98,
    totalProfit: 287.99,
    totalOrders: 4,
    pendingOrders: 3,
    totalProducts: 7,
    lowStockCount: 2,
    unitsSold: 7,
    averageOrderValue: 125.5,
  });
});

test('low stock lists items at or below threshold, most urgent first', async (t) => {
  const { app } = setup(t, { seed: true });

  const res = await request(app).get('/api/dashboard').expect(200);

  assert.deepEqual(
    res.body.lowStock.map((item) => [item.name, item.quantity]),
    [
      ['Studio Arc Task Lamp', 3],
      ['Prism Runner Sneakers', 4],
    ]
  );
  assert.equal(res.body.lowStock[0].costPrice, 21);
  assert.equal(res.body.lowStock[0].imageUrl, '/images/seed/lamp.jpg');
});

test('salesByDay returns seven consecutive UTC days that reconcile with totals', async (t) => {
  const { app } = setup(t, { seed: true });

  const res = await request(app).get('/api/dashboard').expect(200);
  const days = res.body.salesByDay;

  assert.equal(days.length, 7);
  const today = new Date();
  const expectedDates = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - 6 + index));
    return date.toISOString().slice(0, 10);
  });
  assert.deepEqual(days.map((day) => day.date), expectedDates);
  for (const day of days) {
    assert.match(day.label, /^[A-Z][a-z]{2}$/);
    assert.ok(day.revenue >= 0);
    assert.ok(day.orders >= 0);
  }
  closeTo(days.reduce((sum, day) => sum + day.revenue, 0), 501.98);
  closeTo(days.reduce((sum, day) => sum + day.profit, 0), 287.99);
  assert.equal(days.reduce((sum, day) => sum + day.orders, 0), 4);
  // Seeded order 4 was placed four hours ago and falls within the window.
  assert.ok(days.reduce((sum, day) => sum + day.revenue, 0) > 0);
});

test('top products exclude cancelled orders and sort by units then revenue', async (t) => {
  const { app } = setup(t, { seed: true });

  const res = await request(app).get('/api/dashboard').expect(200);
  const top = res.body.topProducts;

  assert.equal(top.length, 5);
  assert.deepEqual(
    top.map((item) => [item.name, item.unitsSold, item.revenue]),
    [
      ['Morning Ritual Coffee Mug', 2, 48],
      ['Aurora Wireless Headphones', 1, 129.99],
      ['Halo Minimal Watch', 1, 119],
      ['Trailhead Everyday Backpack', 1, 84],
      ['Prism Runner Sneakers', 1, 74.5],
    ]
  );
  assert.ok(!top.some((item) => item.name === 'Studio Arc Task Lamp'));
  assert.ok(top.every((item) => item.imageUrl));
});

test('recent orders are newest first and limited to five', async (t) => {
  const { app } = setup(t, { seed: true });

  const res = await request(app).get('/api/dashboard').expect(200);

  assert.deepEqual(
    res.body.recentOrders.map((order) => order.code),
    ['ORD-0004', 'ORD-0003', 'ORD-0005', 'ORD-0002', 'ORD-0001']
  );
  assert.ok(res.body.recentOrders.every((order) => Array.isArray(order.items)));
});

test('dashboard works on an empty store and reflects new orders and cancellations', async (t) => {
  const { app } = setup(t);
  const empty = await request(app).get('/api/dashboard').expect(200);
  assert.deepEqual(empty.body.stats, {
    totalRevenue: 0,
    totalProfit: 0,
    totalOrders: 0,
    pendingOrders: 0,
    totalProducts: 0,
    lowStockCount: 0,
    unitsSold: 0,
    averageOrderValue: 0,
  });
  assert.equal(empty.body.salesByDay.length, 7);
  assert.ok(empty.body.salesByDay.every((day) => day.revenue === 0 && day.orders === 0));
  assert.deepEqual(empty.body.topProducts, []);
  assert.deepEqual(empty.body.lowStock, []);
  assert.deepEqual(empty.body.recentOrders, []);

  const product = await request(app)
    .post('/api/products')
    .send({
      name: 'Dashboard Test Lamp',
      description: 'A bright little lamp used to test dashboard aggregation.',
      category: 'Home',
      imageUrl: '/images/seed/lamp.jpg',
      costPrice: 20,
      salePrice: 50,
      quantity: 2,
    })
    .expect(201);
  const payload = {
    customer: { name: 'Test Buyer', email: 'buyer@example.com' },
    address: {
      line1: '1 Test Way',
      city: 'Testville',
      state: 'CA',
      postalCode: '90001',
      country: 'United States',
      phone: '555-010-9999',
    },
    paymentMethod: 'card',
    items: [{ productId: product.body.product.id, quantity: 2 }],
  };
  const order = await request(app).post('/api/orders').send(payload).expect(201);
  await request(app)
    .patch(`/api/orders/${order.body.order.id}/status`)
    .send({ status: 'cancelled' })
    .expect(200);

  const afterCancel = await request(app).get('/api/dashboard').expect(200);
  assert.equal(afterCancel.body.stats.totalRevenue, 0);
  assert.equal(afterCancel.body.stats.totalOrders, 0);
  assert.equal(afterCancel.body.stats.unitsSold, 0);
  assert.equal(afterCancel.body.stats.totalProducts, 1);
  assert.equal(afterCancel.body.stats.lowStockCount, 1);

  const second = await request(app).post('/api/orders').send(payload).expect(409);
  assert.match(second.body.error, /left in stock/i);
});
