import test from 'node:test';
import assert from 'node:assert/strict';
import { adminRequest as request, testSupabase } from './helpers/auth.js';
import { createApp } from '../app.js';
import { openDatabase } from '../db.js';

function setup(t, { seed = false } = {}) {
  const db = openDatabase(':memory:', { seed });
  t.after(() => db.close());
  return { db, app: createApp(db, { serveStatic: false, supabase: testSupabase }) };
}

const closeTo = (actual, expected) =>
  assert.ok(
    Math.abs(actual - expected) < 0.005,
    `expected ${actual} to be within 0.005 of ${expected}`
  );

test('GET /api/customers aggregates seeded orders into a customer directory', async (t) => {
  const { app } = setup(t, { seed: true });
  const res = await request(app).get('/api/customers').expect(200);

  assert.equal(res.body.customers.length, 5);
  assert.deepEqual(
    res.body.customers.map((customer) => [customer.email, customer.totalOrders]),
    [
      ['maya.chen@example.com', 1],
      ['priya.sharma@example.com', 1],
      ['lucas.meyer@example.com', 1],
      ['daniel.okafor@example.com', 1],
      ['aisha.khan@example.com', 1],
    ]
  );

  const byEmail = Object.fromEntries(res.body.customers.map((c) => [c.email, c]));
  closeTo(byEmail['maya.chen@example.com'].totalSpent, 177.99);
  closeTo(byEmail['daniel.okafor@example.com'].totalSpent, 81.49);
  closeTo(byEmail['priya.sharma@example.com'].totalSpent, 158.5);
  closeTo(byEmail['lucas.meyer@example.com'].totalSpent, 84);
  assert.equal(byEmail['aisha.khan@example.com'].totalSpent, 0);
  assert.equal(byEmail['aisha.khan@example.com'].cancelledOrders, 1);
  assert.equal(byEmail['maya.chen@example.com'].name, 'Maya Chen');
  assert.ok(res.body.customers.every((customer) => customer.lastOrderAt));

  closeTo(res.body.stats.lifetimeRevenue, 501.98);
  assert.equal(res.body.stats.totalCustomers, 5);
  assert.equal(res.body.stats.repeatCustomers, 0);
  assert.equal(res.body.stats.activeCustomers, 4);
  closeTo(res.body.stats.averageLifetimeValue, 100.4);
});

test('GET /api/customers counts repeat customers and ignores case in emails', async (t) => {
  const { app } = setup(t);
  const product = await request(app)
    .post('/api/products')
    .send({
      name: 'Customer Test Lamp',
      description: 'A lamp used to verify customer aggregation.',
      category: 'Home',
      imageUrl: '/images/seed/lamp.jpg',
      costPrice: 10,
      salePrice: 50,
      quantity: 10,
    })
    .expect(201);
  const order = {
    customer: { name: 'Repeat Buyer', email: 'repeat@example.com' },
    address: {
      line1: '1 Loop Street',
      city: 'Austin',
      state: 'TX',
      postalCode: '78701',
      country: 'United States',
      phone: '555-010-1234',
    },
    paymentMethod: 'card',
    items: [{ productId: product.body.product.id, quantity: 2 }],
  };
  await request(app).post('/api/orders').send(order).expect(201);
  await request(app)
    .post('/api/orders')
    .send({ ...order, customer: { name: 'Repeat Buyer', email: 'REPEAT@example.com' } })
    .expect(201);

  const res = await request(app).get('/api/customers').expect(200);
  assert.equal(res.body.customers.length, 1);
  assert.equal(res.body.customers[0].totalOrders, 2);
  assert.equal(res.body.customers[0].totalSpent, 200);
  assert.equal(res.body.stats.repeatCustomers, 1);
  assert.equal(res.body.stats.averageLifetimeValue, 200);
});
