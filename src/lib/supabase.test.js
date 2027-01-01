import test from 'node:test';
import assert from 'node:assert/strict';

function stubFetch(handler) {
  const original = globalThis.fetch;
  globalThis.fetch = handler;
  return () => {
    globalThis.fetch = original;
  };
}

test('initSupabase loads the Supabase config from /api/config when build-time env is missing', async (t) => {
  const restoreFetch = stubFetch(async (url) => {
    assert.equal(url, '/api/config');
    return new Response(
      JSON.stringify({
        supabaseUrl: 'https://runtime.supabase.co',
        supabaseKey: 'sb_publishable_runtime',
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  });
  t.after(restoreFetch);

  const mod = await import('./supabase.js?runtime-config');
  assert.equal(mod.isSupabaseConfigured, false);
  assert.equal(mod.supabase, null);

  const client = await mod.initSupabase();
  assert.ok(client);
  assert.equal(mod.isSupabaseConfigured, true);
  assert.equal(mod.supabase, client);
  assert.equal(mod.supabase.supabaseUrl, 'https://runtime.supabase.co');
});

test('initSupabase stays in demo mode when /api/config is unavailable', async (t) => {
  const restoreFetch = stubFetch(async () => {
    throw new Error('offline');
  });
  t.after(restoreFetch);

  const mod = await import('./supabase.js?config-offline');
  const client = await mod.initSupabase();
  assert.equal(client, null);
  assert.equal(mod.isSupabaseConfigured, false);
  assert.equal(mod.supabase, null);
});
