import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';
import pg from 'pg';
import { ApiError } from './validation.js';

const { Pool } = pg;
const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const SCHEMA_PATH = path.resolve(__dirname, '..', 'supabase', 'schema.sql');

export function getSupabaseConfig() {
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
  const key =
    process.env.SUPABASE_PUBLISHABLE_KEY ||
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    '';
  const databaseUrl = process.env.DATABASE_URL || '';
  const adminEmails = (process.env.ADMIN_EMAILS || '')
    .split(',')
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
  return { url, key, databaseUrl, adminEmails };
}

export function getPublicSupabaseConfig() {
  const { url, key } = getSupabaseConfig();
  return { supabaseUrl: url, supabaseKey: key };
}

export function createServerSupabaseClient() {
  const { url, key } = getSupabaseConfig();
  if (!url || !key) return null;
  return createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

export function createPgPool(databaseUrl) {
  if (!databaseUrl) return null;
  return new Pool({
    connectionString: databaseUrl,
    ssl: { rejectUnauthorized: false },
    max: 5,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
  });
}

export async function applySupabaseSchema(pool) {
  const sql = fs.readFileSync(SCHEMA_PATH, 'utf8');
  await pool.query(sql);
}

/**
 * Verifies a Supabase Auth bearer JWT when Supabase Auth is enabled.
 * If `requireAdmin` is true and `ADMIN_EMAILS` is configured, restricts access
 * to those emails (case-insensitive).
 */
export function createAuthMiddleware(supabase, { requireAdmin = false } = {}) {
  const { adminEmails } = getSupabaseConfig();
  return async (req, res, next) => {
    if (!supabase) return next();
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
    if (!token) {
      return next(new ApiError(401, 'Sign in required. Please sign in and try again.'));
    }
    try {
      const { data, error } = await supabase.auth.getUser(token);
      if (error || !data?.user) {
        return next(new ApiError(401, 'Your session has expired. Please sign in again.'));
      }
      req.user = data.user;
      if (requireAdmin && adminEmails.length > 0) {
        const email = (data.user.email || '').toLowerCase();
        if (!adminEmails.includes(email)) {
          return next(new ApiError(403, 'Admin access required for this action.'));
        }
      }
      return next();
    } catch {
      return next(new ApiError(401, 'Could not verify your session. Please sign in again.'));
    }
  };
}
