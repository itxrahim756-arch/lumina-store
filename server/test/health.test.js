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

test('GET /api/config exposes the Supabase browser config from server env', async (t) => {
  const previousUrl = process.env.SUPABASE_URL;
  const previousKey = process.env.SUPABASE_PUBLISHABLE_KEY;
  const previousAnon = process.env.SUPABASE_ANON_KEY;
  process.env.SUPABASE_URL = 'https://example.supabase.co';
  process.env.SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_test';
  delete process.env.SUPABASE_ANON_KEY;
  t.after(() => {
    if (previousUrl === undefined) delete process.env.SUPABASE_URL;
    else process.env.SUPABASE_URL = previousUrl;
    if (previousKey === undefined) delete process.env.SUPABASE_PUBLISHABLE_KEY;
    else process.env.SUPABASE_PUBLISHABLE_KEY = previousKey;
    if (previousAnon === undefined) delete process.env.SUPABASE_ANON_KEY;
    else process.env.SUPABASE_ANON_KEY = previousAnon;
  });
  const db = openDatabase(':memory:', { seed: false });
  t.after(() => db.close());
  const app = createApp(db, { serveStatic: false });

  const res = await request(app).get('/api/config').expect(200);
  assert.deepEqual(res.body, {
    supabaseUrl: 'https://example.supabase.co',
    supabaseKey: 'sb_publishable_test',
  });
});
