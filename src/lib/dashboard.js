/**
 * Stable identity key for the dashboard view. Changing this key remounts the
 * dashboard so one identity's data (especially admin data) can never survive
 * an identity transition.
 */
export function dashboardIdentityKey(user) {
  if (!user) return 'guest';
  const id = user.id ?? user.email ?? user.name ?? '';
  return `user:${String(id)}`;
}

/**
 * Copy for read-only demo mode. Local/SQLite demo profiles are not
 * authentication, so only offer an admin sign-in when Supabase Auth exists.
 */
export function demoModeCopy({ isSupabaseAuth }) {
  if (isSupabaseAuth) {
    return {
      showAdminSignIn: true,
      subtitle:
        'A read-only preview with sample products, orders, customers and charts. Sign in as an administrator to manage the store.',
      bannerNote:
        'Product edits, order updates, customer management and settings require administrator sign-in.',
    };
  }
  return {
    showAdminSignIn: false,
    subtitle:
      'A read-only preview with sample products, orders, customers and charts. Administrator management requires Supabase Auth to be configured on the server.',
    bannerNote:
      'Product edits, order updates, customer management and settings are disabled in local demo mode and require Supabase Auth to be configured on the server.',
  };
}
