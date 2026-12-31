import { createPgApp } from '../server/app-pg.js';
import { createPgPool, createServerSupabaseClient, getSupabaseConfig } from '../server/supabase.js';

let app = null;
let initError = null;

try {
  const { databaseUrl } = getSupabaseConfig();
  if (!databaseUrl) {
    throw new Error('DATABASE_URL environment variable is required for the Vercel API.');
  }

  const pool = globalThis.__luminaPgPool || createPgPool(databaseUrl);
  if (!globalThis.__luminaPgPool) globalThis.__luminaPgPool = pool;

  const supabase = globalThis.__luminaSupabase || createServerSupabaseClient();
  if (!globalThis.__luminaSupabase && supabase) globalThis.__luminaSupabase = supabase;

  app = createPgApp(pool, { supabase });
} catch (error) {
  initError = error;
  console.error('[api] Initialization failed:', error?.message || error);
}

export default function handler(req, res) {
  if (app) return app(req, res);
  res.statusCode = 500;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(
    JSON.stringify({
      error: 'The API is not configured correctly.',
      detail: initError?.message || 'Unknown initialization error',
    })
  );
}
