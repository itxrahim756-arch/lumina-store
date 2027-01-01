import test from 'node:test';
import assert from 'node:assert/strict';
import { dashboardIdentityKey, demoModeCopy } from './dashboard.js';

test('dashboardIdentityKey separates guests and changes with the signed-in identity', () => {
  assert.equal(dashboardIdentityKey(null), 'guest');
  assert.notEqual(
    dashboardIdentityKey({ id: 'admin-1', email: 'admin@example.com' }),
    dashboardIdentityKey({ id: 'customer-1', email: 'customer@example.com' })
  );
  assert.equal(
    dashboardIdentityKey({ id: 'user-1', email: 'first@example.com' }),
    dashboardIdentityKey({ id: 'user-1', email: 'renamed@example.com' })
  );
  assert.notEqual(
    dashboardIdentityKey({ email: 'first@example.com', name: 'First' }),
    dashboardIdentityKey({ email: 'second@example.com', name: 'Second' })
  );
  assert.equal(
    dashboardIdentityKey({ email: 'same@example.com', name: 'One' }),
    dashboardIdentityKey({ email: 'same@example.com', name: 'Two' })
  );
});

test('demoModeCopy offers admin sign-in only when Supabase Auth is configured', () => {
  const enabled = demoModeCopy({ isSupabaseAuth: true });
  assert.equal(enabled.showAdminSignIn, true);
  assert.match(enabled.subtitle, /Sign in as an administrator/);
  assert.match(enabled.bannerNote, /require administrator sign-in/);

  const disabled = demoModeCopy({ isSupabaseAuth: false });
  assert.equal(disabled.showAdminSignIn, false);
  assert.match(disabled.subtitle, /Supabase Auth/);
  assert.match(disabled.bannerNote, /Supabase Auth/);
  assert.doesNotMatch(
    `${disabled.subtitle} ${disabled.bannerNote}`,
    /Sign in as an administrator|require administrator sign-in/
  );
});
