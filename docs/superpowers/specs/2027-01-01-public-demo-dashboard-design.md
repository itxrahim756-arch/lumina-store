# Public Read-Only Demo Dashboard — Design

Date: 2027-01-01
Status: Implemented and verified (95 tests pass; build succeeds; logged-out browser smoke passed)

## Intent and why
Lumina is a demo store. Visitors should be able to open `/dashboard` without signing in and explore realistic statistics, products, sample orders and charts, while real customer data and all administrative operations stay protected.

## Goals
- `/dashboard` is publicly viewable without signing in.
- Signed-out (and non-admin) visitors see a clearly labeled **demo mode** with synthetic statistics, products, sample orders, customers and charts.
- New public endpoint `GET /api/demo/dashboard` returns synthetic data only; it never reads real orders, customers, settings or products from the database.
- All existing admin endpoints keep their verified-Supabase-admin protection: dashboard real data, customers, order list, product mutations, order status updates, settings writes/reset.
- Dashboard UI hides/removes mutation controls in demo mode (product add/edit/delete, order status actions, settings).
- Works in both SQLite API (`server/app.js`) and Vercel/Postgres API (`server/app-pg.js`).
- Existing database connections, schema and auth configuration are unchanged.

## Non-goals / unchanged
- Real store admin dashboard for signed-in admins keeps real data and functionality.
- Storefront, cart, checkout, tracking, and `POST /api/orders` behavior unchanged.
- No schema changes, no new dependencies.
- Protected endpoints still fail closed (`503`) when Supabase auth is not configured.

## Approaches considered
1. **Dedicated synthetic public demo endpoint (chosen).** `GET /api/demo/dashboard` builds deterministic demo data in code from relative dates. No real DB rows can leak; works identically on SQLite and Postgres/Vercel; existing admin routes unchanged.
2. Strip/sanitize real dashboard data for public visitors. Rejected: harder to guarantee no private data leaks (names, totals, order patterns) and still exposes the real store shape.
3. Re-open existing `/api/dashboard` and `/api/orders` publicly with redaction. Rejected: larger auth surface change and risk of accidental write exposure.

## Design
- **`server/demo-dashboard.js`**: exports `getDemoDashboard(now)`. Defines synthetic demo products (reusing public seed image assets), fake customers at `@demo.lumina.example`, sample orders with `DEMO-0001…` codes spread across the last 400 days (covering the 7-day, 30-day and 12-month windows plus prior comparison periods), including delivered/active/cancelled statuses. Computes dashboard stats, 7d/30d/1y sales series, low stock, top products, recent orders and customer summary using the same business rules as real data (cancelled excluded from sales/profit/top products).
- **API**: public `GET /api/demo/dashboard` in `server/app.js` and `server/app-pg.js`, returning `{ demo: true, notice, generatedAt, dashboard, products, orders, customers, settings }`. In `server/app-pg.js` the route is registered before the database bootstrap middleware so demo requests never query Postgres.
- **Frontend `DashboardPage`**: waits for auth readiness, then keys the dashboard view by signed-in identity so one account's loaded data is discarded immediately on any identity change (including admin → non-admin). If a signed-in user exists it attempts the existing admin endpoints. On 401/403/503 it drops any loaded admin data and falls back to demo mode; signed-out visitors go straight to demo mode. Demo mode shows a prominent "Demo data — read only" banner, generic welcome, an "Admin sign in" action only when Supabase Auth is configured (local demo profiles are not authentication), and hides the Settings tab. Products/Orders/Overview/OrderDetail receive a `readOnly` flag that removes mutation controls while keeping browsing, charts, search and read-only order viewing. ProductsTab uses the demo low-stock threshold so demo figures stay self-consistent. Admins retain the current experience.
- **Tests**: SQLite and Postgres API tests prove unauthenticated demo access works (including with Supabase configured and unconfigured), demo payload contains only synthetic emails/codes and no real DB data, and every admin endpoint still rejects unauthenticated/non-admin access (existing tests retained).

## Verification
- `npm test`: 95 pass, 0 fail.
- `npm run build`: exit 0.
- Browser smoke against production build (`npm start`, port 3105, logged out, local Supabase auth configured): demo banner and read-only labels render; Settings hidden; Products/Orders/Customers contain only synthetic data and no mutation controls; demo order modal and low-stock guidance are read-only; Admin sign-in opens the login modal; no horizontal overflow at 390px on all four tabs; 0 page/console errors; all unauthenticated admin reads/writes (including product POST/PUT/DELETE, order status PATCH, settings PUT/reset, and `POST /api/orders`) return 401 while `/api/demo/dashboard` returns 200 and product count stays 7. Admin UI with live credentials was not exercised in the browser; it is covered by existing admin API/security tests.
