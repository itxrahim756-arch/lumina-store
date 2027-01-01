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

const validProduct = {
  name: 'Linen Desk Organizer',
  description: 'A compact desk organizer with three trays and a soft felt base.',
  category: 'Home',
  imageUrl: '/images/seed/lamp.jpg',
  costPrice: 12.5,
  salePrice: 29.99,
  quantity: 18,
};

test('GET /api/products returns the seeded catalog', async (t) => {
  const { app } = setup(t, { seed: true });

  const res = await request(app).get('/api/products').expect(200);

  assert.equal(res.body.products.length, 7);
  const headphones = res.body.products[0];
  assert.equal(headphones.name, 'Aurora Wireless Headphones');
  assert.equal(headphones.costPrice, 62);
  assert.equal(headphones.salePrice, 129.99);
  assert.equal(headphones.quantity, 24);
  assert.equal(headphones.imageUrl, '/images/seed/headphones.jpg');
  assert.equal(headphones.cost_price, undefined);
  assert.match(headphones.createdAt, /^\d{4}-\d{2}-\d{2}T/);
});

test('GET /api/products/:id returns one product and 404 when missing', async (t) => {
  const { app } = setup(t);

  const created = await request(app).post('/api/products').send(validProduct).expect(201);
  const found = await request(app).get(`/api/products/${created.body.product.id}`).expect(200);

  assert.equal(found.body.product.name, validProduct.name);
  await request(app).get('/api/products/99999').expect(404);
  await request(app).get('/api/products/not-a-number').expect(400);
});

test('POST /api/products creates a product and trims text fields', async (t) => {
  const { app } = setup(t);

  const res = await request(app)
    .post('/api/products')
    .send({ ...validProduct, name: '  Linen Desk Organizer  ', category: ' Home ' })
    .expect(201);

  assert.equal(res.body.product.name, 'Linen Desk Organizer');
  assert.equal(res.body.product.category, 'Home');
  assert.equal(res.body.product.costPrice, 12.5);
  assert.equal(res.body.product.salePrice, 29.99);
  assert.equal(res.body.product.quantity, 18);
  assert.equal(res.body.product.imageUrl, '/images/seed/lamp.jpg');
  assert.ok(res.body.product.id > 0);

  const list = await request(app).get('/api/products').expect(200);
  assert.equal(list.body.products.length, 1);
});

test('POST /api/products accepts numeric strings and round prices to cents', async (t) => {
  const { app } = setup(t);

  const res = await request(app)
    .post('/api/products')
    .send({ ...validProduct, costPrice: '10.25', salePrice: '19.999', quantity: '7' })
    .expect(201);

  assert.equal(res.body.product.costPrice, 10.25);
  assert.equal(res.body.product.salePrice, 20);
  assert.equal(res.body.product.quantity, 7);
});

test('POST /api/products rejects invalid fields', async (t) => {
  const { app } = setup(t);
  const invalidCases = [
    [{ name: 'A' }, /name/i],
    [{ description: 'short' }, /description/i],
    [{ category: '' }, /category/i],
    [{ costPrice: -1 }, /cost price/i],
    [{ salePrice: -5 }, /sale price/i],
    [{ costPrice: 'abc' }, /cost price/i],
    [{ quantity: 1.5 }, /quantity/i],
    [{ quantity: -2 }, /quantity/i],
    [{ quantity: 1000001 }, /quantity/i],
    [{ imageUrl: 'javascript:alert(1)' }, /image/i],
    [{ imageUrl: 'data:image/svg+xml;base64,PHN2Zz4=' }, /image/i],
    [{ imageUrl: `data:image/png;base64,${'a'.repeat(2500001)}` }, /image/i],
  ];

  for (const [patch, pattern] of invalidCases) {
    const res = await request(app)
      .post('/api/products')
      .send({ ...validProduct, ...patch })
      .expect(400);
    assert.match(res.body.error, pattern);
  }

  const list = await request(app).get('/api/products').expect(200);
  assert.equal(list.body.products.length, 0);
});

test('POST /api/products accepts an uploaded PNG data URL', async (t) => {
  const { app } = setup(t);
  const imageUrl = `data:image/png;base64,${'a'.repeat(200)}`;

  const res = await request(app)
    .post('/api/products')
    .send({ ...validProduct, imageUrl })
    .expect(201);

  assert.equal(res.body.product.imageUrl, imageUrl);
});

test('PUT /api/products/:id updates a product or returns 404', async (t) => {
  const { app } = setup(t);
  const created = await request(app).post('/api/products').send(validProduct).expect(201);
  const id = created.body.product.id;

  const updated = await request(app)
    .put(`/api/products/${id}`)
    .send({ ...validProduct, name: 'Oak Desk Organizer', salePrice: 34.5, quantity: 0 })
    .expect(200);

  assert.equal(updated.body.product.id, id);
  assert.equal(updated.body.product.name, 'Oak Desk Organizer');
  assert.equal(updated.body.product.salePrice, 34.5);
  assert.equal(updated.body.product.quantity, 0);
  assert.equal(updated.body.product.createdAt, created.body.product.createdAt);

  const invalid = await request(app)
    .put(`/api/products/${id}`)
    .send({ ...validProduct, name: '' })
    .expect(400);
  assert.match(invalid.body.error, /name/i);

  await request(app).put('/api/products/424242').send(validProduct).expect(404);
});

test('DELETE /api/products/:id removes a product and returns 404 afterwards', async (t) => {
  const { app } = setup(t);
  const created = await request(app).post('/api/products').send(validProduct).expect(201);
  const id = created.body.product.id;

  await request(app).delete(`/api/products/${id}`).expect(204);
  await request(app).get(`/api/products/${id}`).expect(404);
  await request(app).delete(`/api/products/${id}`).expect(404);
});

test('malformed JSON gets a JSON error response', async (t) => {
  const { app } = setup(t);

  const res = await request(app)
    .post('/api/products')
    .set('Content-Type', 'application/json')
    .send('{"name": ')
    .expect(400);

  assert.match(res.body.error, /invalid json/i);
});
