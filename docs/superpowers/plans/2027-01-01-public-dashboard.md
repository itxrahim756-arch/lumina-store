# Public Seller Dashboard Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the seller dashboard and all its data/actions publicly usable without signing in, in both SQLite and Vercel/Postgres APIs.

**Architecture:** Remove auth middleware from dashboard read/write routes; keep `requireAuth` only on `POST /api/orders` (storefront checkout). Remove the dashboard page login gate and make the greeting handle signed-out visitors.

**Tech Stack:** React 19, Vite, Express 5, `node:test` + `supertest`, `node:sqlite`, Postgres `pg` for Vercel.

**Spec:** `docs/superpowers/specs/2027-01-01-public-dashboard-design.md`

## Global Constraints
- Do not change storefront shopping, cart, checkout, `POST /api/orders`, database schema, or existing data.
- Keep both APIs (SQLite and Postgres) in parity.
- No secrets printed or modified.
- TDD: failing test before code.

## Review Focus
- Signed-out visitor opens `/dashboard` after a hard refresh; must load stats/products/orders/customers, not a login gate or error.
- Public mutations from the dashboard (add/edit/delete product, status update, settings save/reset) work without an Authorization header even when Supabase auth is configured.
- Checkout `POST /api/orders` still requires sign-in when Supabase auth is configured.
- Existing signed-in users still see their name in the dashboard greeting; signed-out users see generic copy without crashing.
- Empty/new database dashboard still renders without auth.

---

### Task 1: SQLite API public dashboard routes

**Files:**
- Modify: `server/app.js`, `server/routes/orders.js`
- Test: `server/test/public-dashboard.test.js` (create)

**Interfaces:**
- `createApp(db, { supabase })` still accepts middleware factory; route wiring changes:
  - `/api/products` mutations `requireAdmin` not applied.
  - `/api/orders` `GET /` public; `POST /` keeps `requireAuth`; `PATCH /:id/status` public.
  - `/api/dashboard`, `/api/customers` public; `/api/settings` writes public.

- [ ] **Step 1: Write failing tests** in `server/test/public-dashboard.test.js`: create SQLite app with seeded DB and a stub `supabase` object (`{ auth: { getUser: async () => ({ data: null, error: new Error('should not be called') }) } }`) so auth middleware would reject requests. Assert without token: GET `/api/dashboard` 200, GET `/api/orders` 200, GET `/api/customers` 200; POST/PUT/DELETE `/api/products` succeed; PATCH `/api/orders/:id/status` succeeds; PUT `/api/settings` and POST `/api/settings/reset` succeed; POST `/api/orders` returns 401.
- [ ] **Step 2: Run `node --test server/test/public-dashboard.test.js`** — expect failures (401) for public endpoints.
- [ ] **Step 3: Update `server/app.js` and `server/routes/orders.js`** to remove `requireAdmin` wiring as above, keeping `POST /api/orders` `requireAuth`.
- [ ] **Step 4: Run test file and full `npm test`** — expect all pass.
- [ ] **Step 5: Commit** (`git add server/...; git commit -m "feat: make dashboard routes public in SQLite API"`).

### Task 2: Postgres API (Vercel) public dashboard routes

**Files:**
- Modify: `server/app-pg.js`

**Interfaces:**
- Routes change to same public/auth split as Task 1.

- [ ] **Step 1: Update `server/app-pg.js`** remove `requireAdmin` from product POST/PUT/DELETE, `GET /api/orders` `requireAuth`, `PATCH /api/orders/:id/status`, `GET /api/customers`, `GET /api/dashboard`, `PUT /api/settings`, `POST /api/settings/reset`. Keep `POST /api/orders` with `requireAuth`.
- [ ] **Step 2: Verify handler locally** with `node --env-file=.env` and a stub supabase `{ auth: { getUser: async () => { throw new Error('should not be called') } } }` against the configured Postgres DB: GET `/api/dashboard`, `/api/orders`, `/api/customers` return 200; POST `/api/orders` without token returns 401.
- [ ] **Step 3: Commit** (`git add server/app-pg.js; git commit -m "feat: make dashboard routes public in Postgres API"`).

### Task 3: Dashboard page without login gate

**Files:**
- Modify: `src/pages/DashboardPage.jsx`

**Interfaces:**
- Remove `LoginGate` import/early return.
- `useEffect` fetches dashboard data regardless of `user`; user change no longer triggers gate/reset blocking. Keep reloadKey refresh.
- Greeting: signed-in `Good to see you, {firstName}.`; signed-out `Welcome to the seller dashboard.`; caption: signed-in `Signed in as {user.name} · demo data, no real sales`; signed-out `Public demo dashboard · no sign-in required`.

- [ ] **Step 1: Update `src/pages/DashboardPage.jsx`** accordingly; remove unused `LoginGate` import.
- [ ] **Step 2: Run `npm run build`** — expect exit 0.
- [ ] **Step 3: Browser verification** (Playwright against production build on local `npm start` with fresh localStorage): open `/dashboard` logged out, confirm no login dialog/gate, overview data loads, products/orders/customers tabs render, add/edit/delete action opens and works without sign-in.
- [ ] **Step 4: Commit** (`git add src/pages/DashboardPage.jsx; git commit -m "feat: open seller dashboard to everyone"`).

### Task 4: Docs, final verification, push

**Files:**
- Modify: `AGENTS.md`, `CONTEXT.md`

- [ ] Document public dashboard behavior (dashboard routes no auth; `POST /api/orders` still auth; login gate removed) and test count.
- [ ] Run `npm test` (all pass) and `npm run build` (exit 0).
- [ ] Commit docs, push `main`, verify live `/api/dashboard` 200 without token once deployed.
