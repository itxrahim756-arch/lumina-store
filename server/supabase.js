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
 * An admin is either:
 *  - a user whose trusted Supabase `app_metadata.role` is `admin` (set with
 *    the service-role key, never editable by the user), or
 *  - a user with a verified email address listed in the server-only
 *    `ADMIN_EMAILS` environment variable (case-insensitive, comma-separated).
 *
 * Any other user is not an admin. When neither source grants admin access the
 * request is denied.
 */
export function isAdminUser(user) {
  if (!user) return false;
  const role =
    typeof user.app_metadata?.role === 'string'
      ? user.app_metadata.role.trim().toLowerCase()
      : '';
  if (role === 'admin') return true;
  const roles = Array.isArray(user.app_metadata?.roles) ? user.app_metadata.roles : [];
  if (roles.some((item) => typeof item === 'string' && item.trim().toLowerCase() === 'admin')) {
    return true;
  }
  const email = typeof user.email === 'string' ? user.email.trim().toLowerCase() : '';
  if (!email) return false;
  // Only trust an allowlisted email when Supabase marks the address verified.
  if (!user.email_confirmed_at && !user.confirmed_at) return false;
  const { adminEmails } = getSupabaseConfig();
  return adminEmails.includes(email);
}

/**
 * Verifies a Supabase Auth bearer JWT when Supabase Auth is enabled.
 *
 * - `requireAdmin`: requires a valid token belonging to an admin.
 * - `failClosed`: reject requests when no auth provider is configured. Used for
 *   customer/admin endpoints; the storefront order-placement route keeps the
 *   legacy demo behavior when auth is not configured.
 */
export function createAuthMiddleware(supabase, { requireAdmin = false, failClosed = false } = {}) {
  const enforce = requireAdmin || failClosed;
  return async (req, res, next) => {
    if (!supabase) {
      if (enforce) {
        return next(
          new ApiError(503, 'Authentication is not configured. Admin access is unavailable.')
        );
      }
      return next();
    }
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
      if (requireAdmin && !isAdminUser(data.user)) {
        return next(new ApiError(403, 'Admin access required for this action.'));
      }
      return next();
    } catch {
      return next(new ApiError(401, 'Could not verify your session. Please sign in again.'));
    }
  };
}
