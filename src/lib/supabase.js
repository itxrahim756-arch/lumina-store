import { createClient } from '@supabase/supabase-js';

const env = import.meta.env || {};
const envUrl = env.VITE_SUPABASE_URL || '';
const envKey = env.VITE_SUPABASE_PUBLISHABLE_KEY || env.VITE_SUPABASE_ANON_KEY || '';

function createBrowserClient(url, key) {
  return createClient(url, key, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });
}

export let isSupabaseConfigured = Boolean(envUrl && envKey);
export let supabase = isSupabaseConfigured ? createBrowserClient(envUrl, envKey) : null;

/**
 * Ensures the browser Supabase client exists. Builds made without VITE_*
 * variables fall back to the public runtime config from the API so auth
 * (and therefore the seller dashboard) still works on deployed hosts.
 */
export async function initSupabase() {
  if (supabase) return supabase;
  try {
    const response = await fetch('/api/config', {
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) return null;
    const data = await response.json();
    const url = typeof data?.supabaseUrl === 'string' ? data.supabaseUrl.trim() : '';
    const key = typeof data?.supabaseKey === 'string' ? data.supabaseKey.trim() : '';
    if (!url || !key) return null;
    supabase = createBrowserClient(url, key);
    isSupabaseConfigured = true;
    return supabase;
  } catch {
    return null;
  }
}
