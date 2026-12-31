import { createApp } from './app.js';
import { DEFAULT_DB_PATH, openDatabase } from './db.js';
import { loadEnvFile } from './env.js';
import { createPgPool, createServerSupabaseClient, getSupabaseConfig } from './supabase.js';

loadEnvFile();

const port = Number(process.env.PORT) || 3001;
const dbPath = process.env.DATABASE_PATH || DEFAULT_DB_PATH;
const { url, databaseUrl } = getSupabaseConfig();

const db = openDatabase(dbPath, { seed: true });
const supabase = createServerSupabaseClient();
const pgPool = createPgPool(databaseUrl);
const app = createApp(db, { supabase, pgPool });

const server = app.listen(port, () => {
  console.log(`[api] Lumina API running at http://localhost:${port}`);
  if (supabase) {
    console.log(`[api] Supabase Auth enabled (${url})`);
  }
  if (pgPool) {
    pgPool
      .query('SELECT 1')
      .then(() => console.log('[api] Supabase Postgres connection ready'))
      .catch((error) => console.warn(`[api] Supabase Postgres warning: ${error.message}`));
  }
  console.log('[api] Run `npm run dev` to open the storefront on http://localhost:5173');
});

function shutdown() {
  server.close(async () => {
    try {
      db.close();
    } catch {
      // Database is already closed.
    }
    if (pgPool) {
      try {
        await pgPool.end();
      } catch {
        // Pool is already closed.
      }
    }
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
