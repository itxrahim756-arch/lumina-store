# Reset Store Data (Brand-New Store Handover) — Short Design

## Intent & why
When handing Lumina over to a client, the owner needs a single working action in the dashboard to wipe all demo/test data (products, orders, tracking history, customer details, custom settings, and local cart) so the client starts with a completely empty, brand-new store.

## Goals, non-goals, anti-goals
- **Goals:**
  - Delete all rows from `order_events`, `order_items`, `orders`, `products`, and `settings` in one transaction.
  - Reset `sqlite_sequence` entries for cleared tables so the client's first product/order starts at ID `1` (`ORD-0001`).
  - Persist `settings.key = 'skip_seed'` (`'true'`) so future server restarts do **not** re-seed demo data.
  - Clear the local browser shopping cart (`lumina.cart.v1`) and reload store settings to defaults.
  - Provide a working **Danger Zone → Delete all data** button in Dashboard → Settings protected by a typed `DELETE` confirmation modal.
- **Non-goals:**
  - Real authentication/authorization around the reset endpoint (this is explicitly a demo store with no real auth).
  - Running the reset against the current live database during implementation (only wire up and test against in-memory SQLite).
  - Clearing the current `lumina.user.v1` demo sign-in profile (keeps the user inside the dashboard after reset).
- **Anti-goals:**
  - Never allow a single stray click to wipe the store.
  - Never silently re-insert demo products/orders on server restart after a reset.

## Approaches considered
1. **Danger Zone button in Settings + `POST /api/settings/reset` + `skip_seed` flag (chosen):** Works directly from the UI during handover, safe behind a typed `DELETE` confirmation, atomic SQLite transaction.
2. **CLI-only reset script (`npm run reset`):** Avoids adding a destructive button in the UI, but doesn't satisfy the owner's need for a working button inside the app.

## Design details
- **`server/seed.js`:** Early-return from `seedDatabase(db)` when `settings` has `key = 'skip_seed'` and `value = 'true'`.
- **`server/settings.js`:** Export `resetStoreData(db)` which runs inside `BEGIN IMMEDIATE`: deletes `order_events`, `order_items`, `orders`, `products`, and `settings`; resets `sqlite_sequence` for those tables if present; inserts `('skip_seed', 'true')` into `settings`.
- **`server/routes/settings.js`:** Add `POST /api/settings/reset` requiring `{ confirm: 'DELETE' }` (returns `400` otherwise); responds `200 { ok: true, settings: DEFAULT_SETTINGS, defaults: DEFAULT_SETTINGS }`.
- **`src/context/SettingsContext.jsx`:** Add `resetStoreData()` calling `POST /api/settings/reset` with `{ confirm: 'DELETE' }` and updating local settings state to defaults.
- **`src/components/dashboard/SettingsTab.jsx`:** Add a clearly separated **Danger zone** section with a **Delete all data** button opening a confirmation dialog listing everything wiped and requiring the user to type `DELETE` to enable the destructive action. On confirm: calls `resetStoreData()`, clears the cart (`useCart().clear()`), shows a toast, and triggers `onSaved()` to refresh the dashboard.
- **Demo honesty:** Modal copy clearly notes that because this is a demo store with no real authentication, anyone with dashboard access can use this action.

## Verification
- Automated tests (`npm test`) run strictly against `:memory:` SQLite — verifying rejection without `DELETE`, full wipe across tables, ID reset to `1`/`ORD-0001`, and that `seedDatabase(db)` does not re-seed afterwards.
- Production build (`npm run build`) must succeed cleanly.
