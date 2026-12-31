import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { openDatabase } from '../db.js';
import { createApp } from '../app.js';

test('GET /api/health returns ok', async (t) => {
  const db = openDatabase(':memory:', { seed: false });
  t.after(() => db.close());
  const app = createApp(db, { serveStatic: false });

  const res = await request(app).get('/api/health').expect(200);
  assert.deepEqual(res.body, { status: 'ok', auth: 'demo', database: 'sqlite' });
});
