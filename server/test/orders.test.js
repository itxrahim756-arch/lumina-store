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

let productCounter = 0;

async function createProduct(app, overrides = {}) {
  productCounter += 1;
  const res = await request(app)
    .post('/api/products')
    .send({
      name: `Test Product ${productCounter}`,
      description: 'A test product with a sufficiently long description.',
      category: 'Home',
      imageUrl: '/images/seed/lamp.jpg',
      costPrice: 10,
      salePrice: 40,
      quantity: 10,
      ...overrides,
    })
    .expect(201);
  return res.body.product;
}

function orderPayload(items, overrides = {}) {
  return {
    customer: { name: 'Jamie Rivera', email: 'jamie.rivera@example.com' },
    address: {
      line1: '12 Orchard Street',
      line2: 'Apt 3',
      city: 'Brooklyn',
      state: 'NY',
      postalCode: '11201',
      country: 'United States',
      phone: '+1 555 010 2222',
    },
    paymentMethod: 'card',
    items,
    ...overrides,
  };
}

test('POST /api/orders computes totals, snapshots items, decrements stock and records event', async (t) => {
  const { app } = setup(t);
  const headphones = await createProduct(app, { costPrice: 10, salePrice: 40, quantity: 10 });
  const mug = await createProduct(app, { costPrice: 5, salePrice: 20, quantity: 5 });

  const res = await request(app)
    .post('/api/orders')
    .send(
      orderPayload(
        [
          { productId: headphones.id, quantity: 1 },
          { productId: mug.id, quantity: 2 },
        ],
        {
          customer: { name: '  Jamie Rivera  ', email: ' Jamie.Rivera@Example.com ' },
        }
      )
    )
    .expect(201);

  const order = res.body.order;
  assert.equal(order.id, 1);
  assert.equal(order.code, 'ORD-0001');
  assert.equal(order.trackingNumber, 'LUM000001');
  assert.deepEqual(order.customer, { name: 'Jamie Rivera', email: 'Jamie.Rivera@Example.com' });
  assert.equal(order.address.line2, 'Apt 3');
  assert.equal(order.paymentMethod, 'card');
  assert.equal(order.paymentStatus, 'paid');
  assert.equal(order.status, 'placed');
  assert.equal(order.subtotal, 80);
  assert.equal(order.shipping, 0);
  assert.equal(order.total, 80);
  assert.equal(order.items.length, 2);
  assert.deepEqual(
    order.items.map((item) => [item.name, item.unitPrice, item.quantity, item.lineTotal]),
    [
      [headphones.name, 40, 1, 40],
      [mug.name, 20, 2, 40],
    ]
  );
  assert.equal(order.items[0].costPrice, undefined);
  assert.equal(order.events.length, 1);
  assert.equal(order.events[0].status, 'placed');
  assert.match(order.events[0].note, /placed/i);

  const products = await request(app).get('/api/products').expect(200);
  const byId = Object.fromEntries(products.body.products.map((p) => [p.id, p]));
  assert.equal(byId[headphones.id].quantity, 9);
  assert.equal(byId[mug.id].quantity, 3);
});

test('shipping is charged below $75, COD is pending, and client-side prices are ignored', async (t) => {
  const { app } = setup(t);
  const product = await createProduct(app, { costPrice: 12, salePrice: 30, quantity: 5 });

  const res = await request(app)
    .post('/api/orders')
    .send(
      orderPayload(
        [{ productId: product.id, quantity: 2, unitPrice: 0.01, price: 0.01 }],
        { paymentMethod: 'cod', subtotal: 0.02, total: 0.02, shipping: 0 }
      )
    )
    .expect(201);

  const order = res.body.order;
  assert.equal(order.subtotal, 60);
  assert.equal(order.shipping, 6.99);
  assert.equal(order.total, 66.99);
  assert.equal(order.paymentStatus, 'pending');
});

test('orders at exactly $75 ship free', async (t) => {
  const { app } = setup(t);
  const product = await createProduct(app, { salePrice: 25, quantity: 4 });

  const res = await request(app)
    .post('/api/orders')
    .send(orderPayload([{ productId: product.id, quantity: 3 }], { paymentMethod: 'upi' }))
    .expect(201);

  assert.equal(res.body.order.subtotal, 75);
  assert.equal(res.body.order.shipping, 0);
  assert.equal(res.body.order.total, 75);
  assert.equal(res.body.order.paymentStatus, 'paid');
});

test('duplicate line items are merged into one order line', async (t) => {
  const { app } = setup(t);
  const product = await createProduct(app, { salePrice: 15, quantity: 10 });

  const res = await request(app)
    .post('/api/orders')
    .send(
      orderPayload([
        { productId: product.id, quantity: 1 },
        { productId: product.id, quantity: 2 },
      ])
    )
    .expect(201);

  assert.equal(res.body.order.items.length, 1);
  assert.equal(res.body.order.items[0].quantity, 3);
  assert.equal(res.body.order.subtotal, 45);

  const after = await request(app).get(`/api/products/${product.id}`).expect(200);
  assert.equal(after.body.product.quantity, 7);
});

test('insufficient stock rejects the whole order and leaves every product unchanged', async (t) => {
  const { app } = setup(t);
  const plenty = await createProduct(app, { quantity: 5, salePrice: 10 });
  const scarce = await createProduct(app, { name: 'Scarce Item', quantity: 1, salePrice: 10 });

  const res = await request(app)
    .post('/api/orders')
    .send(
      orderPayload([
        { productId: plenty.id, quantity: 2 },
        { productId: scarce.id, quantity: 2 },
      ])
    )
    .expect(409);
  assert.match(res.body.error, /Only 1 left in stock for Scarce Item/);

  const products = await request(app).get('/api/products').expect(200);
  const byId = Object.fromEntries(products.body.products.map((p) => [p.id, p]));
  assert.equal(byId[plenty.id].quantity, 5);
  assert.equal(byId[scarce.id].quantity, 1);
  assert.equal((await request(app).get('/api/orders').expect(200)).body.orders.length, 0);
});

test('a missing product rejects the order without side effects', async (t) => {
  const { app } = setup(t);
  const product = await createProduct(app, { quantity: 5 });

  const res = await request(app)
    .post('/api/orders')
    .send(
      orderPayload([
        { productId: product.id, quantity: 1 },
        { productId: 99999, quantity: 1 },
      ])
    )
    .expect(404);
  assert.match(res.body.error, /no longer available/i);

  const after = await request(app).get(`/api/products/${product.id}`).expect(200);
  assert.equal(after.body.product.quantity, 5);
  assert.equal((await request(app).get('/api/orders').expect(200)).body.orders.length, 0);
});

test('POST /api/orders validates customer, address, payment method and items', async (t) => {
  const { app } = setup(t);
  const product = await createProduct(app);
  const goodItem = [{ productId: product.id, quantity: 1 }];
  const base = orderPayload(goodItem);

  const cases = [
    [{ ...base, customer: { name: 'J', email: 'jamie@example.com' } }, /customer name/i],
    [{ ...base, customer: { name: 'Jamie', email: 'not-an-email' } }, /email/i],
    [{ ...base, items: [] }, /at least one item/i],
    [{ ...base, items: 'nope' }, /at least one item/i],
    [{ ...base, items: [{ productId: product.id, quantity: 0 }] }, /quantity/i],
    [{ ...base, items: [{ productId: product.id, quantity: 100 }] }, /quantity/i],
    [{ ...base, items: [{ productId: product.id, quantity: 1.5 }] }, /quantity/i],
    [{ ...base, items: [{ productId: 'abc', quantity: 1 }] }, /product/i],
    [{ ...base, paymentMethod: 'bitcoin' }, /payment method/i],
    [{ ...base, address: { ...base.address, line1: '' } }, /address line 1/i],
    [{ ...base, address: { ...base.address, city: '' } }, /city/i],
    [{ ...base, address: { ...base.address, state: '' } }, /state/i],
    [{ ...base, address: { ...base.address, postalCode: '' } }, /postal code/i],
    [{ ...base, address: { ...base.address, country: '' } }, /country/i],
    [{ ...base, address: { ...base.address, phone: '12' } }, /phone/i],
    [{ ...base, address: undefined }, /address/i],
  ];

  for (const [payload, pattern] of cases) {
    const res = await request(app).post('/api/orders').send(payload).expect(400);
    assert.match(res.body.error, pattern, JSON.stringify(payload));
  }

  const productAfter = await request(app).get(`/api/products/${product.id}`).expect(200);
  assert.equal(productAfter.body.product.quantity, 10);
});

test('GET /api/orders filters by email case-insensitively and lists newest first', async (t) => {
  const { app } = setup(t, { seed: true });

  const all = await request(app).get('/api/orders').expect(200);
  assert.equal(all.body.orders.length, 5);
  const dates = all.body.orders.map((order) => order.createdAt);
  assert.deepEqual(dates, [...dates].sort().reverse());
  assert.equal(all.body.orders.at(-1).customer.name, 'Maya Chen');
  assert.equal(all.body.orders.at(-1).items.length, 2);
  assert.equal(all.body.orders.at(-1).events.length, 5);
  assert.equal(all.body.orders.filter((o) => o.status === 'delivered').length, 1);

  const filtered = await request(app)
    .get('/api/orders')
    .query({ email: '  MAYA.CHEN@EXAMPLE.COM ' })
    .expect(200);
  assert.equal(filtered.body.orders.length, 1);
  assert.equal(filtered.body.orders[0].customer.name, 'Maya Chen');

  const none = await request(app)
    .get('/api/orders')
    .query({ email: 'nobody@example.com' })
    .expect(200);
  assert.equal(none.body.orders.length, 0);
});

test('GET /api/orders/:id returns an order, 404 when missing and 400 for a bad id', async (t) => {
  const { app } = setup(t, { seed: true });

  const res = await request(app).get('/api/orders/1').expect(200);
  assert.equal(res.body.order.code, 'ORD-0001');
  assert.equal(res.body.order.trackingNumber, 'LUM000001');
  assert.equal(res.body.order.address.line1, '18 Willow Lane');
  await request(app).get('/api/orders/9999').expect(404);
  await request(app).get('/api/orders/nope').expect(400);
});

test('PATCH moves an order through every status and records timeline events', async (t) => {
  const { app } = setup(t);
  const product = await createProduct(app);
  const created = await request(app)
    .post('/api/orders')
    .send(orderPayload([{ productId: product.id, quantity: 1 }]))
    .expect(201);
  const id = created.body.order.id;

  for (const status of ['processing', 'shipped', 'out_for_delivery', 'delivered']) {
    const res = await request(app).patch(`/api/orders/${id}/status`).send({ status }).expect(200);
    assert.equal(res.body.order.status, status);
  }

  const final = await request(app).get(`/api/orders/${id}`).expect(200);
  assert.deepEqual(
    final.body.order.events.map((event) => event.status),
    ['placed', 'processing', 'shipped', 'out_for_delivery', 'delivered']
  );
  assert.ok(final.body.order.events.every((event) => event.note.length > 0));
  assert.ok(final.body.order.events.every((event) => event.createdAt));

  await request(app).patch(`/api/orders/${id}/status`).send({ status: 'processing' }).expect(409);
  await request(app).patch(`/api/orders/${id}/status`).send({ status: 'cancelled' }).expect(409);
});

test('PATCH rejects skipped, unknown and invalid status changes', async (t) => {
  const { app } = setup(t, { seed: true });

  const skipped = await request(app)
    .patch('/api/orders/4/status')
    .send({ status: 'shipped' })
    .expect(409);
  assert.match(skipped.body.error, /Cannot change order status from placed to shipped/);

  await request(app).patch('/api/orders/4/status').send({ status: 'teleported' }).expect(400);
  await request(app).patch('/api/orders/4/status').send({}).expect(400);
  await request(app).patch('/api/orders/9999/status').send({ status: 'processing' }).expect(404);
});

test('cancelling a paid order refunds it, while COD stays pending and cannot advance', async (t) => {
  const { app } = setup(t);
  const product = await createProduct(app);

  const paid = await request(app)
    .post('/api/orders')
    .send(orderPayload([{ productId: product.id, quantity: 1 }], { paymentMethod: 'card' }))
    .expect(201);
  const cancelledPaid = await request(app)
    .patch(`/api/orders/${paid.body.order.id}/status`)
    .send({ status: 'cancelled' })
    .expect(200);
  assert.equal(cancelledPaid.body.order.status, 'cancelled');
  assert.equal(cancelledPaid.body.order.paymentStatus, 'refunded');
  assert.deepEqual(
    cancelledPaid.body.order.events.map((event) => event.status),
    ['placed', 'cancelled']
  );

  const cod = await request(app)
    .post('/api/orders')
    .send(orderPayload([{ productId: product.id, quantity: 1 }], { paymentMethod: 'cod' }))
    .expect(201);
  const cancelledCod = await request(app)
    .patch(`/api/orders/${cod.body.order.id}/status`)
    .send({ status: 'cancelled' })
    .expect(200);
  assert.equal(cancelledCod.body.order.paymentStatus, 'pending');

  await request(app)
    .patch(`/api/orders/${cod.body.order.id}/status`)
    .send({ status: 'processing' })
    .expect(409);
});
