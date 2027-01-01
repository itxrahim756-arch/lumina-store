# CONTEXT — Lumina Order Tracker

Last updated: 2027-01-01

## Public read-only demo dashboard (2027-01-01, current)

Request: `/dashboard` should be viewable by every visitor without admin sign-in, showing clearly labeled demo statistics, product info, sample orders and charts; real customer data must not be exposed and all admin operations must stay protected by Supabase auth.

- Design: `docs/superpowers/specs/2027-01-01-public-demo-dashboard-design.md`. Chosen approach: dedicated public synthetic endpoint; existing admin routes untouched.
- `server/demo-dashboard.js` (`getDemoDashboard`): deterministic in-memory demo products (7, seed image assets), 15 sample orders (`DEMO-0001`…, `DEMO0000001`… tracking), 7 fictional customers (`@demo.lumina.example`), events/addresses/payment fields, and computed dashboard payload (stats, sales 7d/30d/1y, salesByDay, lowStock, topProducts, recentOrders) plus customer stats/settings. Relative dates keep charts populated. Never reads either database.
- Public API: `GET /api/demo/dashboard` added in `server/app.js` (SQLite) and `server/app-pg.js` (Vercel/Postgres), returning `{ demo:true, notice, generatedAt, dashboard, products, orders, customers, settings }`. In `app-pg.js` it is registered before the `/api` DB bootstrap middleware, so demo requests issue zero Postgres queries and still work during a DB outage. Admin routes and middleware unchanged.
- Frontend: `src/pages/DashboardPage.jsx` no longer blocks signed-out visitors with `LoginGate`. `DashboardPage` waits for `authReady` then renders `DashboardView` keyed by `dashboardIdentityKey(user)`, so any identity transition (including admin → non-admin) remounts and discards prior state immediately; admin fetch 401/403/503 drops loaded admin data before falling back. Demo loads `/api/demo/dashboard`, shows "Demo data · read only" banner and public read-only caption, hides Settings, and passes `readOnly` + demo low-stock threshold to tabs. `OverviewTab`, `ProductsTab`, `OrdersTab`, `OrderDetailModal` hide all mutation controls and show read-only copy. Signed-in admins still load real `/api/dashboard`, `/api/products`, `/api/orders`, `/api/customers` with full controls. "Admin sign in" CTA only renders when Supabase Auth is configured (`src/lib/dashboard.js` `demoModeCopy`); local demo profiles get accurate copy that admin access requires Supabase Auth, and signed-in non-admins see Sign out.
- Tests added: `server/test/demo-dashboard.test.js` (SQLite: public access with/without seed, no private planted email or seeded emails in payload, synthetic IDs, stats/series/profit/top-product/customer reconciliation and shapes, works with auth unconfigured, admin reads/writes still 401/403/503, admin still gets real data), `server/test/demo-dashboard-pg.test.js` (Postgres/Vercel app with fake pool: public demo ignores fake real order and makes zero DB queries even with an unreachable pool, auth-unconfigured locked admin APIs, admin/customer/unauthenticated matrix), `src/lib/dashboard.test.js` (identity keys and auth-aware demo copy).
- Review fixes (2027-01-01): decoupled PG demo route from DB bootstrap + zero-query test; auth-aware Admin sign-in CTA/copy; identity-keyed dashboard remount + admin data drop on fallback; demo low-stock threshold consistency in ProductsTab; read-only copy for low-stock/order footer/empty state; README/spec wording fixes.
- Verification: `npm test` → **95 pass, 0 fail**. `npm run build` → exit 0. Browser smoke (production build on port 3105, local Supabase auth configured, logged-out): `/dashboard` rendered demo banner + stats, no Settings tab, Products/Orders/Customers read-only (no Add/Edit/Delete/Manage/status buttons), DEMO order modal read-only + read-only low-stock copy, demo emails only, Admin sign-in opened login dialog, 390px no horizontal overflow on all four tabs, 0 page/console errors; live `/api/dashboard`, `/api/customers`, `/api/orders`, `/api/orders/1` GETs and product POST/PUT/DELETE, order status PATCH, settings PUT/reset, and `POST /api/orders` → 401, `/api/demo/dashboard` → 200 with synthetic data, products still 7. Admin UI path not browser-tested with live credentials; covered by admin API/security tests.
- Docs updated: `README.md`, `AGENTS.md`, this file, design spec.

## Security hardening: admin-protected dashboard (2027-01-01)

The earlier public-dashboard behavior was reverted per security requirements.

- Auth (`server/supabase.js`): `isAdminUser` grants admin only for a verified Supabase user with trusted `app_metadata.role`/`roles` containing `admin`, or a **confirmed** email listed in server-only `ADMIN_EMAILS` (case-insensitive, comma-separated; empty list grants no one). `user_metadata` is never trusted.
- Middleware (`createAuthMiddleware`): `requireUser`/`requireAdmin` fail closed (`503`) when no Supabase client is configured; missing/invalid token → `401`; non-admin → `403`.
- SQLite (`server/app.js` + `server/routes/*`) and Postgres (`server/app-pg.js`) parity:
  - Public storefront reads: `GET /api/products`, `GET /api/products/:id`, `GET /api/settings`, `/api/health`, `/api/config`.
  - Admin-only: `/api/dashboard`, `/api/customers`, `GET /api/orders` all, product POST/PUT/DELETE, `PATCH /api/orders/:id/status`, `PUT /api/settings`, `POST /api/settings/reset`.
  - Customer-scoped: `GET /api/orders?email=` only with own signed-in email (unless admin); `GET /api/orders/:id` only owner or admin.
  - `POST /api/orders` keeps legacy local demo behavior when auth is unconfigured and still requires Supabase sign-in when configured.
- Frontend: `DashboardPage` shows `LoginGate` when signed out and an admin-required state on 401/403; `TrackingPage` gates on sign-in and surfaces owner-only errors; `LoginGate` copy adapts when Supabase Auth is configured.
- Regression tests: `server/test/security.test.js`, `server/test/security-pg.test.js`, shared `server/test/helpers/auth.js`; old `public-dashboard*.test.js` removed. Existing API tests now inject an admin Supabase stub.
- Verification: `npm test` → **84 pass, 0 fail**; `npm run build` → exit 0. Post-fix Postgres check: `SELECT 1` succeeded via Session pooler `5432` after percent-encoding. Browser smoke against production build (`http://127.0.0.1:3101`, Supabase auth configured): storefront rendered seeded products; logged-out `/dashboard` showed admin LoginGate, no dashboard data; login modal opened with password field; product/settings GETs 200 while all protected GETs/writes returned 401; no browser console/page errors. `npm start` health returned `{"status":"ok","auth":"supabase","database":"connected"}`.
- Local `.env`: `DATABASE_URL` diagnosis found 3 `@` chars because the raw 15-char password contains `@` and `/` and was not percent-encoded; host was `aws-0-eu-west-1.pooler.supabase.com` port `6543` (Transaction pooler). Fixed by percent-encoding the password and switching to Session pooler port `5432`; see README/.env.example. `ADMIN_EMAIL` key in `.env` is empty; server reads `ADMIN_EMAILS` (plural).
- Docs updated: `README.md`, `.env.example`, `AGENTS.md`.
- Deployment: not deployed; live URL previously returned `DEPLOYMENT_NOT_FOUND`. Do not deploy until verified admin env is set on Vercel (`ADMIN_EMAILS` or Supabase `app_metadata.role = "admin"`).

## Public Seller Dashboard (2027-01-01, superseded)

User approved full public access because Lumina is a demo project.
- `src/pages/DashboardPage.jsx`: removed `LoginGate`; data loads for signed-out visitors; generic welcome/caption when no user.
- SQLite API (`server/app.js` + `routes/*`): `/api/dashboard`, `/api/customers`, `GET /api/orders`, product POST/PUT/DELETE, `PATCH /api/orders/:id/status`, settings PUT/reset are public. `POST /api/orders` still uses `requireAuth`.
- Postgres API (`server/app-pg.js`): same public/auth split.
- Tests added in `server/test/public-dashboard.test.js` using a rejecting Supabase stub to prove routes work without tokens and `POST /api/orders` still returns 401.
- `npm test`: 76 pass, 0 fail. `npm run build`: exit 0.
- Postgres API runtime check with fake `pg` pool + rejecting Supabase stub: GET `/api/dashboard`, `/api/orders`, `/api/customers` → 200; POST `/api/orders` → 401. Regression test added in `server/test/public-dashboard-pg.test.js`.
- Final code review: Important docs drift (README/.env.example still said ADMIN_EMAILS gates dashboard) fixed; added pg wiring test; minors deferred: dead `requireAdmin` const in app-pg, empty-store+auth-free combined test, brief generic-greeting flash before Supabase session resolves.
- Browser verification (Playwright, production build, logged-out, temp SQLite, `DATABASE_URL='postgres://127.0.0.1:1/none'`): `/dashboard` renders generic welcome + public caption, no login dialog; Products tab shows seed product + Add product; Orders tab shows ORD; 0 page errors, 0 failed responses.
- Note: local `.env` has a malformed `DATABASE_URL` (contains 3 `@` chars); to run `server/index.js` locally for verification, `DATABASE_URL` must be overridden/empty until fixed. Browser verification runs with `DATABASE_URL=''` + temp SQLite DB.

## Supabase "Invalid API key" incident (2027-01-01, after ADMIN_EMAILS added on Vercel)

Report: creating an account on the deployed site shows Supabase "Invalid API key" after adding `ADMIN_EMAILS` and redeploying.

Diagnosis (verified live, no secrets printed):
- Live `/api/health` → `200 {status:'ok', auth:'supabase', database:'postgres'}` (server env is configured).
- Live `/api/config` → `supabaseUrl` = `https://qpnhhwcjsprjschrbyyc.supabase.co` (same as local, correct project).
- Live `/api/config` → `supabaseKey` starts with `sb_publishable_`, length **47**; local `.env` valid key length **46**.
- Comparison (hash/prefix only): live key = local valid key + **one extra trailing character**.
- Live key against `<url>/auth/v1/settings` → `401 {"message":"Invalid API key"}`.
- Local `.env` key against same endpoint → `200`.
- `ADMIN_EMAILS` is not read by any Supabase client config; it only filters dashboard admin emails. Not the cause.

Vercel variables code actually reads:
- Backend `server/supabase.js`: `SUPABASE_URL` (fallback `VITE_SUPABASE_URL`); `SUPABASE_PUBLISHABLE_KEY` (fallback `VITE_SUPABASE_PUBLISHABLE_KEY`, then `SUPABASE_ANON_KEY`).
- Frontend `src/lib/supabase.js`: `VITE_SUPABASE_URL`; `VITE_SUPABASE_PUBLISHABLE_KEY` (fallback `VITE_SUPABASE_ANON_KEY`); otherwise runtime `GET /api/config` (served from backend env).
- Expected key type: current `sb_publishable_...` publishable key (legacy anon key also works via fallback). Local project matches.

Required user action (Vercel dashboard, cannot be done from repo): replace `SUPABASE_PUBLISHABLE_KEY` with the exact publishable key from Supabase (no trailing extra char); also sync `VITE_SUPABASE_PUBLISHABLE_KEY` if set (it is baked at build time). Confirm `SUPABASE_URL` / `VITE_SUPABASE_URL` stay `https://qpnhhwcjsprjschrbyyc.supabase.co`. Redeploy is required. Status: waiting for user to update Vercel env, then verify `/api/config` key passes `/auth/v1/settings`.

## Dashboard 401 incident (2027-01-01)

Report: deployed storefront works, dashboard does not.

Root cause (confirmed from the live bundle `https://lumina-store-bay.vercel.app/assets/index-BRp0B3sd.js`): the deployed client bundle contained no Supabase URL (`qpnhhwcjsprjschrbyyc` / `supabase.co` absent), so `isSupabaseConfigured` was false in the browser. Sign-in fell back to demo mode (name/email, no token), while the deployed API (`/api/health` → `auth: "supabase"`) required a Supabase bearer token for `/api/dashboard`, `/api/orders` and `/api/customers`, returning 401. The Vercel server env had Supabase configured; the build-time `VITE_*` vars were missing at bundle build time.

Fix:
- Added public `GET /api/config` (in `server/app.js` and `server/app-pg.js`) returning `{ supabaseUrl, supabaseKey }` from server env via `getPublicSupabaseConfig()` in `server/supabase.js`.
- `src/lib/supabase.js` now fetches `/api/config` in `initSupabase()` when `VITE_*` env vars are absent; `src/main.jsx` awaits it before rendering.
- Tests added: `server/test/health.test.js` (`/api/config`) and `src/lib/supabase.test.js` (runtime fallback + offline demo mode).

Verification (2027-01-01):
- `npm test` → 69 pass, 0 fail.
- `npm run build` → exit 0.
- Local pg handler with `.env` → `/api/config` 200 with the Supabase URL/key.
- Build made with `.env` temporarily renamed (no `VITE_*` vars) served through `server/index.js` + Playwright: login modal shows Supabase password auth mode, `/api/config` returns the project URL, no page errors.
- Deployed APIs verified: `/api/health` 200 `auth: supabase`, `/api/products` 200, `/api/settings` 200, dashboard/orders/customers 401 without bearer token.

## Deployment incident (2026-12-31)

Report: "backend is not working when i deploy it ... dashboard is not working"; deployed frontend opened but showed no products/shop/dashboard.

Root cause (confirmed with `git ls-tree -r --name-only HEAD`): `vercel.json` (commit c379938) rewrote `/api/*` → `/api/index.js`, but `api/index.js` and `server/app-pg.js` were untracked and absent from `main`/origin. No serverless function existed in the deployed repo → all `/api/*` failed.

Fixes applied:
- Committed `api/index.js`, `server/app-pg.js`, `server/setup-supabase.js`, `src/components/LoginModal.jsx` and the deployment docs/config.
- `api/index.js`: graceful 500 JSON when `DATABASE_URL` is missing instead of crashing at import.
- `vercel.json`: `functions["api/index.js"].includeFiles = "supabase/schema.sql"`.
- `server/app-pg.js`: `/api/health` bypasses the bootstrap middleware and returns 503 with `code`, `message` and a pooler `hint` for direct `*.supabase.co` hosts.
- `.env.example` + `README.md`: Vercel deployment section; `DATABASE_URL` must use Supabase Session/Transaction pooler (IPv4) on Vercel, not direct IPv6-only `db.<ref>.supabase.co`.

Verification evidence (local, 2026-12-31):
- `npm test` → 66 pass, 0 fail.
- `npm run build` → exit 0.
- Actual `api/index.js` handler with `.env` against Supabase DB: `/api/health` 200 `{status:'ok',auth:'supabase',database:'postgres'}`, `/api/products` 200, `/api/dashboard` 401 (no bearer token).
- Fake direct host `db.fake.supabase.co` → `/api/health` 503 with hint.
- `SELECT 1` via `createPgPool` against local `.env` DB → connected in ~1.5s from this machine.

Still depends on Vercel project config (cannot be verified from here): env vars set for Production + Preview and a redeploy. After push, check `https://<deployment>/api/health`.
