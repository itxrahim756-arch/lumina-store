import test from 'node:test';
import assert from 'node:assert/strict';
import supertest from 'supertest';
import { createApp } from '../app.js';
import { openDatabase } from '../db.js';
import { adminToken, customerToken, makeRequest, testSupabase } from './helpers/auth.js';

function setup(t, { seed = true, supabase = testSupabase } = {}) {
  const db = openDatabase(':memory:', { seed });
  t.after(() => db.close());
  const app = createApp(db, { serveStatic: false, supabase });
  return { db, app };
}

test('public demo dashboard is available without sign-in and returns synthetic data', async (t) => {
  const { db, app } = setup(t);
  // Plant a private real order in the database to prove the demo endpoint never reads it.
  db.prepare("UPDATE orders SET customer_email = 'private.real@customer.test' WHERE id = 1").run();

  const res = await supertest(app).get('/api/demo/dashboard').expect(200);

  assert.equal(res.body.demo, true);
  assert.match(res.body.notice, /demo/i);
  assert.ok(res.body.dashboard);
  assert.ok(Array.isArray(res.body.products) && res.body.products.length > 0);
  assert.ok(Array.isArray(res.body.orders) && res.body.orders.length > 0);
  assert.ok(Array.isArray(res.body.customers.customers));
  assert.ok(res.body.customers.customers.length > 0);

  // Synthetic identifiers only.
  for (const order of res.body.orders) {
    assert.match(order.code, /^DEMO-/);
    assert.match(order.customer.email, /@demo\.lumina\.example$/);
  }
  for (const customer of res.body.customers.customers) {
    assert.match(customer.email, /@demo\.lumina\.example$/);
  }
  const serialized = JSON.stringify(res.body);
  assert.ok(!serialized.includes('private.real@customer.test'));
  assert.ok(!serialized.includes('maya.chen@example.com'));
  assert.ok(!serialized.includes('daniel.okafor@example.com'));

  // Dashboard charts/stats are populated and reconcile with demo orders.
  const { stats, sales, salesByDay, recentOrders } = res.body.dashboard;
  assert.ok(stats.totalOrders > 0);
  assert.ok(stats.totalRevenue > 0);
  assert.equal(sales['7d'].points.length, 7);
  assert.equal(sales['30d'].points.length, 30);
  assert.equal(sales['1y'].points.length, 12);
  assert.equal(salesByDay.length, 7);
  assert.equal(recentOrders.length, 5);
  const nonCancelled = res.body.orders.filter((order) => order.status !== 'cancelled');
  assert.equal(stats.totalOrders, nonCancelled.length);
  const revenue = nonCancelled.reduce((sum, order) => sum + order.total, 0);
  assert.ok(Math.abs(stats.totalRevenue - revenue) < 0.01);
});

test('demo analytics reconcile profit, top products and customer stats', async (t) => {
  const { app } = setup(t);
  const res = await supertest(app).get('/api/demo/dashboard').expect(200);
  const { orders, products, dashboard, customers, settings } = res.body;
  const activeOrders = orders.filter((order) => order.status !== 'cancelled');
  const costById = new Map(products.map((product) => [product.id, product.costPrice]));

  const expectedProfit = activeOrders.reduce(
    (sum, order) =>
      sum +
      order.items.reduce(
        (lineSum, item) =>
          lineSum + (item.unitPrice - costById.get(item.productId)) * item.quantity,
        0
      ),
    0
  );
  assert.ok(Math.abs(dashboard.stats.totalProfit - expectedProfit) < 0.01);

  const unitsByProduct = new Map();
  for (const order of activeOrders) {
    for (const item of order.items) {
      unitsByProduct.set(item.productId, (unitsByProduct.get(item.productId) ?? 0) + item.quantity);
    }
  }
  for (const top of dashboard.topProducts) {
    assert.equal(top.unitsSold, unitsByProduct.get(top.productId));
  }
  assert.equal(
    dashboard.stats.unitsSold,
    [...unitsByProduct.values()].reduce((sum, units) => sum + units, 0)
  );
  assert.equal(customers.stats.totalCustomers, customers.customers.length);
  assert.ok(Math.abs(customers.stats.lifetimeRevenue - dashboard.stats.totalRevenue) < 0.01);
  assert.equal(dashboard.thresholds.lowStockThreshold, settings.lowStockThreshold);
  assert.equal(
    dashboard.lowStock.length,
    Math.min(5, products.filter((product) => product.quantity <= settings.lowStockThreshold).length)
  );
  for (const product of products) {
    assert.equal(typeof product.name, 'string');
    assert.equal(typeof product.costPrice, 'number');
    assert.equal(typeof product.salePrice, 'number');
    assert.equal(typeof product.quantity, 'number');
  }
  for (const order of orders) {
    assert.ok(Array.isArray(order.items) && order.items.length > 0);
    assert.ok(Array.isArray(order.events) && order.events.length > 0);
    assert.equal(typeof order.address.city, 'string');
    assert.equal(typeof order.total, 'number');
  }
});

test('public demo dashboard works even when the database is empty', async (t) => {
  const { app } = setup(t, { seed: false });
  const res = await supertest(app).get('/api/demo/dashboard').expect(200);
  assert.equal(res.body.demo, true);
  assert.ok(res.body.products.length > 0);
  assert.ok(res.body.orders.length > 0);
  assert.ok(res.body.dashboard.stats.totalOrders > 0);
});

test('public demo dashboard works when Supabase auth is not configured', async (t) => {
  const { app } = setup(t, { supabase: null });
  const res = await supertest(app).get('/api/demo/dashboard').expect(200);
  assert.equal(res.body.demo, true);

  // Admin endpoints still fail closed when auth is not configured.
  await supertest(app).get('/api/dashboard').expect(503);
  await supertest(app).post('/api/products').send({}).expect(503);
});

test('admin operations stay protected while the demo dashboard is public', async (t) => {
  const { app } = setup(t);
  const raw = makeRequest(app);
  const customer = makeRequest(app, customerToken);
  const admin = makeRequest(app, adminToken);

  await raw.get('/api/demo/dashboard').expect(200);

  for (const path of ['/api/dashboard', '/api/customers', '/api/orders']) {
    await raw.get(path).expect(401);
    await customer.get(path).expect(403);
  }
  await raw.get('/api/orders/1').expect(401);
  await raw.post('/api/products').send({}).expect(401);
  await raw.patch('/api/orders/4/status').send({ status: 'processing' }).expect(401);
  await raw.put('/api/settings').send({ storeName: 'Hijacked' }).expect(401);
  await raw.post('/api/settings/reset').send({ confirm: 'DELETE' }).expect(401);

  // Signed-in admins still get real store data, not the demo payload.
  const real = await admin.get('/api/dashboard').expect(200);
  assert.equal(real.body.demo, undefined);
  assert.ok(real.body.recentOrders.some((order) => order.customer.email.endsWith('@example.com')));
});
