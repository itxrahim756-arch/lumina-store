import { loadEnvFile } from './env.js';
import { applySupabaseSchema, createPgPool, getSupabaseConfig } from './supabase.js';

loadEnvFile();
const { url, databaseUrl } = getSupabaseConfig();

if (!databaseUrl) {
  console.error('[supabase] DATABASE_URL is not set in .env');
  process.exit(1);
}

const pool = createPgPool(databaseUrl);
try {
  const { rows } = await pool.query('SELECT current_database() AS db, version() AS version');
  console.log(`[supabase] Connected to ${url || 'Supabase Postgres'}`);
  console.log(`[supabase] Database: ${rows[0].db}`);
  await applySupabaseSchema(pool);
  console.log('[supabase] Schema applied successfully (supabase/schema.sql)');
  const tables = await pool.query(
    "SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename"
  );
  console.log(
    `[supabase] Public tables: ${tables.rows.map((row) => row.tablename).join(', ') || 'none'}`
  );
} catch (error) {
  console.error('[supabase] Setup failed:', error.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
