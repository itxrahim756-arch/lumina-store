import { seedPgDatabase } from './app-pg.js';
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
  const { rows } = await pool.query('SELECT current_database() AS db');
  console.log(`[supabase] Connected to ${url || 'Supabase Postgres'}`);
  console.log(`[supabase] Database: ${rows[0].db}`);
  await applySupabaseSchema(pool);
  console.log('[supabase] Schema applied successfully (supabase/schema.sql)');
  await seedPgDatabase(pool);
  const products = await pool.query('SELECT COUNT(*)::int AS count FROM products');
  const orders = await pool.query('SELECT COUNT(*)::int AS count FROM orders');
  console.log(`[supabase] Ready: ${products.rows[0].count} products, ${orders.rows[0].count} orders`);
} catch (error) {
  console.error('[supabase] Setup failed:', error.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
