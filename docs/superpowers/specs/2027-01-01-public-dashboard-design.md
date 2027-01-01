# Public Seller Dashboard (Full Access) — Design

Date: 2027-01-01
Status: Approved by user

## Intent and why
Lumina is a demo project. The owner wants anyone visiting the site to be able to open the seller dashboard and use all of its controls without signing in, so reviewers can explore stats, products, orders, customers and settings freely.

## Goals
- `/dashboard` renders for signed-out visitors (no `LoginGate`).
- Dashboard data is public: `GET /api/dashboard`, `GET /api/orders`, `GET /api/customers`.
- Dashboard actions are public: product create/update/delete, order status update, settings update/reset.
- Works in both the local SQLite API (`server/app.js` + routers) and the deployed Vercel/Postgres API (`server/app-pg.js`).
- Signed-in users keep their personalized greeting; signed-out visitors see a generic welcome.

## Non-goals / unchanged
- Storefront shopping, cart, checkout and `POST /api/orders` keep their existing sign-in behavior.
- Public storefront endpoints and `/api/orders/:id` tracking stay as they are.
- No database schema or existing data changes.
- `ADMIN_EMAILS` no longer gates dashboard access.
- Supabase auth remains available for the storefront; nothing in auth configuration is removed.

## Approaches considered
1. **Remove auth middleware from dashboard routes only (chosen).** Keeps checkout/shopping protection intact; smallest surface change. Trade-off: `POST /api/orders` still needs auth while dashboard orders list does not.
2. Remove Supabase auth globally. Simpler code but changes working storefront checkout behavior — rejected.
3. Keep frontend gate but auto-sign-in a demo account. Still depends on Supabase availability and adds latency/complexity — rejected.

## Design
- `server/app.js`: pass no-op/omit `requireAdmin` for products, orders status, dashboard, customers, settings; keep `requireAuth` only for `POST /api/orders`.
- `server/routes/*`: keep optional middleware parameters for compatibility; default already no-op. For orders router, `GET /` no longer uses `requireAuth`, `POST /` keeps it, `PATCH /:id/status` no longer uses `requireAdmin`.
- `server/app-pg.js`: remove `requireAuth` from `GET /api/orders`; remove `requireAdmin` from product mutations, `PATCH /api/orders/:id/status`, `GET /api/customers`, `GET /api/dashboard`, `PUT /api/settings`, `POST /api/settings/reset`. Keep `requireAuth` on `POST /api/orders`.
- `src/pages/DashboardPage.jsx`: drop `LoginGate` early return; always fetch dashboard data; greeting/caption fall back when `user` is null; reset only transient state when needed, never block loading on user.
- Tests: add unauthenticated access tests with a configured Supabase-like middleware/config to prove dashboard reads/writes succeed without tokens; keep runtime fallback tests. Run `npm test` and `npm run build`; browser-check `/dashboard` logged out.

## What is left to builder
Implement via failing tests first, update `AGENTS.md`/`CONTEXT.md`, verify build and logged-out dashboard, commit and push.
