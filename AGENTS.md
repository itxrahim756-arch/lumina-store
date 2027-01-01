# Online Store / Order Tracker — Project Guide

## Current status (2027-01-01)

- Complete, working full-stack demo store named **Lumina**: public storefront, cart, demo/Supabase sign-in, simulated checkout, customer-scoped order tracking, a public read-only demo dashboard, and admin-protected real seller dashboard controls.
- Public read-only demo dashboard (2027-01-01): `GET /api/demo/dashboard` is public in both SQLite (`server/app.js`, after static JSON setup) and Postgres/Vercel (`server/app-pg.js`, registered before the DB bootstrap middleware so it never queries Postgres) APIs and returns only synthetic data from `server/demo-dashboard.js` (`demo: true`, `DEMO-` orders, `@demo.lumina.example` customers, fictional addresses). `/dashboard` shows it to signed-out visitors and non-admin/local-profile users with a "Demo data · read only" banner; mutation controls and Settings are hidden. The dashboard view is keyed by signed-in identity (`dashboardIdentityKey`) so admin data is discarded immediately on any identity change, and loaded admin data is dropped before falling back to demo. "Admin sign in" is offered only when Supabase Auth is configured (`demoModeCopy`); local profiles see accurate copy instead. Demo Products uses the demo low-stock threshold. Signed-in admins still load real data and full controls via the existing admin APIs. No database rows are exposed by the demo endpoint.
- Security hardening (2027-01-01): real dashboard/customers/orders-list/product mutations/order-status/settings writes require a verified admin; customers can only read their own orders; protected endpoints fail closed when auth is not configured. Storefront reads and the synthetic demo endpoint remain public. The earlier full-public-dashboard change was reverted and must not be restored.
- Verified on this machine:
  - `npm test` → **95 pass, 0 fail** (API integration tests including public demo access/data-isolation/analytics tests, Postgres demo zero-query test, security regression tests for SQLite and Postgres wiring + cart/format/settings/dashboard-mode helper tests).
  - `npm run build` → Vite production build succeeds into `dist/`.
  - Public demo browser smoke (Playwright-core + cached Chromium, ad hoc script in temp dir) against `npm start` production build on port 3105 with local Supabase auth configured and logged-out `/dashboard`: demo banner and "Public demo · read-only" label render, no Settings tab, no Add product/Edit/Delete or status action buttons, DEMO orders and `@demo.lumina.example` customers only, read-only demo order modal and read-only low-stock copy, Admin sign-in opens login modal, all four tabs have no horizontal overflow at 390px, 0 page/console errors, and `/api/demo/dashboard` returns 200 with 15 demo orders/7 demo products. Unauthenticated admin reads/writes (`/api/dashboard`, `/api/customers`, `/api/orders`, `/api/orders/1`, product POST/PUT/DELETE, order status PATCH, settings PUT/reset, and `POST /api/orders`) all returned 401 and product count stayed 7. (Admin UI path covered by existing admin API/security tests; not browser-tested with live Supabase credentials.)
  - `npm run dev` → Express API on 3001 and Vite dev server on 5173 start together; `/api/health`, storefront, Vite `/api` proxy, and SPA deep links respond.
  - `npm start` (after build) → Express serves the built SPA and API from port 3001, including deep links such as `/product/1`, `/orders/1`, `/dashboard`; unknown `/api/*` returns JSON 404.
  - Browser smoke run (Playwright-core + cached Chromium, ad hoc script kept in the temp dir, not in the repo) passed end-to-end **against the production build on `http://localhost:3001`** with a freshly seeded DB: browsing/search/filter, sign-in gating + pending cart action, cart drawer quantity controls, checkout validation + order placement (COD), orders list + tracking page, dashboard overview, product add with uploaded image, edit (switching to a `/images/...` URL), delete with confirm, advancing an order through every status, cancelling a card-paid order (refund), mobile layouts (390px) without horizontal overflow, and the 404 page. A follow-up mobile probe confirmed no document overflow on the dashboard Products/Orders tabs or inside the product/order modals, and that both modals scroll so their footer actions are reachable. Screenshots are local under git-ignored `screenshots/`.
  - Data persistence verified: stopped and restarted `npm start` against the same `data/store.db`; orders (7 after smoke) and products (7) were unchanged. `data/` was deleted afterwards so the next start re-seeds cleanly.

## Confirmed product requirements (all implemented)

- Demo online shopping website with an attractive storefront and a single shared admin/seller dashboard.
- Products have name, image, category, **cost price, sale price, quantity in stock, and description**.
- Dashboard supports adding/editing/deleting products and viewing store information (sales, profit, orders, stock, chart, low stock, top products) for admins, plus a public read-only demo with synthetic products/orders/customers/charts.
- Local demo sign-in (when Supabase Auth env vars are absent) asks for name/email only and stores a `localStorage` profile (`lumina.user.v1`). **That fallback is not authentication.** When Supabase Auth is configured, sign-in is Supabase email/password and the server verifies bearer tokens. Never present the local fallback as security.
- Shoppers can browse products, use a shopping cart (`localStorage` key `lumina.cart.v1`), and check out with a delivery address and a selectable payment method. Payments are simulated; there is no payment gateway and no card data is collected.
- Placed orders get a numeric id, a derived order code (`ORD-0001`) and tracking number (`LUM000001`), and a trackable status timeline. Customers follow orders at `/orders` and `/orders/:id`; the dashboard advances statuses.
- Frontend and backend start together with `npm run dev`.
- Data persists across server restarts in `data/store.db`.

## Verified stack

- **Frontend:** React 19, Vite 8, React Router 7 (`BrowserRouter`), Tailwind CSS 4 (via `@tailwindcss/vite`), `lucide-react`, bundled variable fonts (`@fontsource-variable/fraunces`, `@fontsource-variable/manrope`) imported at the top of `src/index.css`. Theme tokens (`cream`, `forest`, `clay`, `sun`, `font-display`, `font-sans`, shadows) live in `@theme` in `src/index.css`.
- **Backend:** Express 5 REST API under `/api`, ES modules.
- **Database:** SQLite through Node's built-in `node:sqlite` (`DatabaseSync`) — no native SQLite package, no external service.
- **Dev runner:** `concurrently` (`npm run dev` → `dev:server` + `dev:client`).
- **Tests:** `node:test` + `supertest`.

## Commands (verified)

| Command | Result |
| --- | --- |
| `npm install` | Installs dependencies from `package-lock.json` / `package.json`. |
| `npm run dev` | Runs API (`node --watch server/index.js`, port 3001) and Vite (port 5173) together. Storefront: <http://localhost:5173>; Vite proxies `/api` to 3001. |
| `npm run dev:server` / `npm run dev:client` | Run one side only. |
| `npm run build` | Builds the SPA into `dist/` with Vite. |
| `npm start` | Runs `node server/index.js`, serving API + built `dist/` on port 3001. Requires a prior build. |
| `npm test` | Runs `node --test`; discovers tests under `server/test/` and `src/lib/*.test.js`. Expected: 95 pass, 0 fail. |

Environment variables: `PORT` (default `3001`) and `DATABASE_PATH` (default `data/store.db`) are read in `server/index.js`. The Vite proxy hard-codes `http://localhost:3001` in `vite.config.js`, so changing `PORT` for dev also requires updating `vite.config.js`.

## Entry points and file map

- API entry: `server/index.js` → `openDatabase(DATABASE_PATH)` then `createApp(db)`.
- App factory: `server/app.js` (`createApp(db, { serveStatic = true, supabase = null, pgPool = null })`): JSON body limit `6mb`, health route, routers, static `dist/` + SPA fallback for GET requests that don't start with `/api`, JSON 404 for unknown `/api/*`, and centralized error handling (`ApiError`, `entity.too.large` → 413, malformed JSON → 400, otherwise 500).
- Auth: `server/supabase.js` (`createAuthMiddleware`, `isAdminUser`). Admin = verified Supabase bearer user with `app_metadata.role === 'admin'`/`app_metadata.roles` containing `admin`, or a confirmed email in `ADMIN_EMAILS`; never `user_metadata`. Protected routes fail closed (`503`) when no Supabase client is configured.
- DB/schema/seed: `server/db.js` (`openDatabase`, `DEFAULT_DB_PATH`), `server/seed.js` (`seedDatabase`), `server/constants.js`.
- Validation: `server/validation.js` (`validateProduct`, `validateImageUrl`, `ApiError`).
- Orders: `server/routes/orders.js` + `server/orders-service.js` (`createOrder`, `listOrders`, `getOrder`, `updateOrderStatus`).
- Dashboard aggregation: `server/routes/dashboard.js` (`getDashboard`).
- Public demo data: `server/demo-dashboard.js` (`getDemoDashboard`), synthesized in memory and independent of either database; served at `GET /api/demo/dashboard` in `server/app.js` and `server/app-pg.js`.
- Frontend entry: `src/main.jsx` → `src/App.jsx` (BrowserRouter; ToastProvider > AuthProvider > CartProvider; `ScrollManager` handles `/#shop` hash scrolling; Header/Footer hidden on `/dashboard`; global LoginModal and CartDrawer).
- Helpers: `src/lib/api.js` (`api.get/post/put/patch/del`), `src/lib/cart.js` (tested reducer + pure helpers), `src/lib/format.js` (tested formatters/labels), `src/lib/hooks.js` (`useLockBodyScroll`, `useEscapeKey`).
- Contexts: `src/context/AuthContext.jsx`, `CartContext.jsx`, `ToastContext.jsx`.
- Pages: `src/pages/HomePage.jsx`, `ProductPage.jsx`, `CheckoutPage.jsx`, `OrdersPage.jsx`, `TrackingPage.jsx`, `DashboardPage.jsx`, `NotFoundPage.jsx`.
- Shared components: `src/components/` (`Header`, `Footer`, `Logo`, `LoginModal`, `LoginGate`, `CartDrawer`, `ProductCard`, `ProductImage`, `QuantityStepper`, `StatusBadge`, `ToastStack`).
- Dashboard components: `src/components/dashboard/` (`OverviewTab`, `ProductsTab`, `OrdersTab`, `ProductFormModal`, `OrderDetailModal`, `ConfirmDialog`). `OverviewTab`, `ProductsTab`, `OrdersTab`, and `OrderDetailModal` accept `readOnly` to hide mutation controls and label demo orders.
- Seed images: `public/images/seed/*.jpg`; favicon `public/favicon.svg`.

## Frontend routes

| Route | Page | Notes |
| --- | --- | --- |
| `/` | HomePage | Hero, spotlight, shop grid (`#shop`) with search, category filter, sort (`featured`, `price-asc`, `price-desc`, `name`). Add-to-cart is login-gated via pending action. |
| `/product/:id` | ProductPage | Stock state, quantity stepper (max stock, capped 99), add to cart, buy-it-now, related products, not-found/error states. |
| `/checkout` | CheckoutPage | Empty-cart state; login gate + auto-opens login modal if cart has items and user absent; contact/address/payment form (card, upi, netbanking, cod); server error displayed; clears cart and navigates to `/orders/:id?placed=1`. |
| `/orders` | OrdersPage | Login-gated; fetches `/api/orders?email=` for the signed-in email; empty/error states. |
| `/orders/:id` | TrackingPage | Login-gated: owner or admin only (server enforces); timeline (desktop horizontal, mobile vertical), event history, cancelled state, address/payment/items; `?placed=1` shows success banner when status is `placed`. |
| `/dashboard` | DashboardPage | Public read-only demo by default: signed-out visitors and non-admin/local-profile users load `/api/demo/dashboard` and see a "Demo data · read only" banner, Overview/Products/Orders/Customers tabs without mutation controls, and no Settings tab. Signed-in admins load real data from `/api/dashboard`, `/api/products`, `/api/orders`, `/api/customers` and keep full management plus Settings. Tabs synced to `?tab=` (`overview` default, `products`, `orders`, `customers`, `settings`); refresh after mutations. |
| `*` | NotFoundPage | Friendly 404 with link home. |

## API routes

- `GET /api/health` → `{ status: 'ok' }`.
- `GET /api/config` → `{ supabaseUrl, supabaseKey }` from server env (public; used by the SPA when `VITE_*` vars were missing at build time). Empty strings in SQLite demo mode.
- `GET /api/demo/dashboard` → `{ demo:true, notice, generatedAt, dashboard, products, orders, customers, settings }` (public, read-only). Synthetic data only; same shapes as real dashboard/products/orders/customers for UI reuse. Never queries the database.
- `GET /api/products` → `{ products: Product[] }` (ordered by id).
- `GET /api/products/:id` → `{ product }`; 400 invalid id, 404 missing.
- `POST /api/products` → `201 { product }` (admin).
- `PUT /api/products/:id` → `{ product }` (admin).
- `DELETE /api/products/:id` → `204`; 404 missing (admin).
- `GET /api/orders` → `{ orders: Order[] }` newest first; requires sign-in. Admin may omit `?email=` to get all orders; a normal customer must pass their own email (`403` otherwise).
- `GET /api/orders/:id` → `{ order }`; requires sign-in; owner or admin only (`403` for other customers), 404 missing.
- `POST /api/orders` → `201 { order }`; still requires Supabase bearer token when Supabase auth is configured (storefront checkout gate kept); body `{ customer:{name,email}, address:{line1,line2?,city,state,postalCode,country,phone}, paymentMethod, items:[{productId,quantity}] }`; 400 validation, 404 missing product, 409 insufficient stock.
- `PATCH /api/orders/:id/status` → `{ order }` with `{ status }` (admin); 400 invalid status, 404 missing order, 409 disallowed transition.
- `GET /api/dashboard` → `{ stats, salesByDay, lowStock, recentOrders, topProducts }` (admin).
- `GET /api/customers` → customer directory (admin).
- `GET /api/settings` → public store settings; `PUT /api/settings` and `POST /api/settings/reset` are admin-only.
- Errors use `{ error: string }`. Unknown `/api/*` → JSON 404. Protected routes return `401` without a valid token, `403` for non-admin/other-customer access, `503` when Supabase Auth is not configured (fail closed).

Product JSON: `{ id, name, description, category, imageUrl, costPrice, salePrice, quantity, createdAt, updatedAt }`. Validation: name 2–100, description 10–2000, category 2–50, costs 0–1,000,000 rounded to cents, quantity integer 0–1,000,000, imageUrl optional (`http(s)://…`, local `/images/...` without `..`, or `data:image/(png|jpeg|webp|gif);base64,...`; trimmed length ≤ 2,500,000 chars).

Order JSON: `{ id, code, trackingNumber, customer:{name,email}, address:{line1,line2,city,state,postalCode,country,phone}, paymentMethod, paymentStatus, subtotal, shipping, total, status, items:[{id,productId,name,imageUrl,unitPrice,quantity,lineTotal}], events:[{id,status,note,createdAt}], createdAt, updatedAt }`. Cost prices are intentionally not exposed in order responses or any storefront endpoint.

Dashboard JSON: `{ stats:{totalRevenue,totalProfit,totalOrders,pendingOrders,totalProducts,lowStockCount,unitsSold,averageOrderValue}, salesByDay:[{date,label,revenue,profit,orders}] (7 UTC days, oldest first, zero-filled), lowStock:Product[] (quantity ≤ 5, lowest first, max 5), recentOrders:Order[] (latest 5, all statuses), topProducts:[{productId,name,imageUrl,unitsSold,revenue}] (max 5, sorted units desc, revenue desc) }`. **Cancelled orders are excluded from all stats, the sales chart, and top products** (including `totalOrders`). Dedicated tests seed revenue `501.98`, profit `287.99`, 4 orders, 3 pending, 7 units sold, AOV `125.50`.

## Business rules

- Free shipping when subtotal ≥ `$75.00` (7500 cents), otherwise `$6.99` (699 cents); totals rounded to cents. Client displays matches server calculations.
- `card`, `upi`, `netbanking` → `paymentStatus: 'paid'`; `cod` → `'pending'` (simulated).
- Order creation runs in `BEGIN IMMEDIATE`: validates products/stock, merges duplicate productIds (validated payload), snapshots name/image/unit price/cost, decrements stock, inserts `placed` event; any failure rolls back stock and order writes.
- Public demo + admin-protected dashboard (2027-01-01): `/dashboard` is publicly viewable in read-only demo mode using only synthetic `GET /api/demo/dashboard` data. The real admin APIs (`/api/dashboard`, `/api/customers`, `GET /api/orders`, product POST/PUT/DELETE, `PATCH /api/orders/:id/status`, `PUT /api/settings`, `POST /api/settings/reset`) still require a verified Supabase admin in both SQLite and Postgres APIs. Admin grants come from trusted `app_metadata.role`/`app_metadata.roles` or confirmed emails in `ADMIN_EMAILS` (empty list grants no one). Customers may only read their own orders. Public storefront reads (`GET /api/products*`, `GET /api/settings`, health/config) and the synthetic demo endpoint stay open. `POST /api/orders` and storefront checkout/cart still require sign-in when Supabase auth is configured. Protected endpoints return `503` when auth is not configured.
- Status transitions (`server/constants.js`): `placed → [processing, cancelled]`, `processing → [shipped, cancelled]`, `shipped → [out_for_delivery]`, `out_for_delivery → [delivered]`, `delivered → []`, `cancelled → []`. Each accepted change appends an event.
- Cancelling a `paid` order sets `paymentStatus` to `refunded`; other statuses keep their payment status. **Stock is not restored on cancellation** (UI copy states this in the cancel confirmation).
- Seed orders: 5 orders for `maya.chen@example.com` (delivered), `daniel.okafor@example.com` (shipped), `priya.sharma@example.com` (processing, COD), `lucas.meyer@example.com` (placed), `aisha.khan@example.com` (cancelled, refunded). Timestamps are relative to first seed time.

## Database & persistence

- File: `data/store.db` (plus WAL/SHM sidecars), created with its directory on first start. Override with `DATABASE_PATH`; tests use `:memory:`.
- WAL mode + `PRAGMA foreign_keys = ON` (non-memory DBs get WAL). Schema uses `CREATE TABLE IF NOT EXISTS` — created idempotently at startup in `server/db.js`. No separate migration system.
- Seeding runs **only when `products` is empty**; sample orders are inserted only if `orders` is also empty. Deleting `data/` (server stopped) and restarting gives a fresh seed.
- Tables: `products`, `orders`, `order_items`, `order_events`, indexes on `orders(customer_email)`, `order_items(order_id)`, `order_events(order_id)`. Deleting a product leaves order item snapshots intact (`order_items.product_id` is not a foreign key).
- Uploaded product images become base64 data URLs stored in `products.image_url`; client limits uploads to 1.8 MB and PNG/JPG/WebP/GIF; server limit 2.5M chars; Express JSON body limit 6 MB.
- Cart (`lumina.cart.v1`) and demo profile (`lumina.user.v1`) live in browser `localStorage`; cart quantities are bounded by stored line stock and normalized on read.

## Environment facts (verified)

- Platform: Windows (`win32`), PowerShell shell. Workspace path contains spaces — quote paths.
- Node `v26.13.1`, npm `12.2.3`, git `2.56.1`; `node:sqlite` (`DatabaseSync`) works.
- PowerShell wraps native stderr in `NativeCommandError`; use `cmd /c "npm run build 2>&1"` or redirect output when exit codes/stderr matter. `cmd /c` output from npm shows notices on stderr; check `$LASTEXITCODE`.
- Git emits harmless LF→CRLF warnings on commit.
- Stopping `npm run dev` on Windows: `taskkill /PID <shell-pid> /T /F` kills the concurrently API/Vite process tree.
- Playwright browsers exist locally under `%LOCALAPPDATA%\ms-playwright`; the smoke script used `playwright-core` 1.66.0 from the globally installed `openclaw` package (`C:\Users\dell\AppData\Roaming\npm\node_modules\openclaw\node_modules\playwright-core`) and was not added as a project dependency. It lives outside the repo and is not required to run the app.
- This machine has ~8 GB RAM and often only ~1 GB free (user's Chrome + Electron apps running). Launching the cached Chromium with default flags during `npm run dev` once crashed the Vite process with a V8 out-of-memory error. The reliable smoke setup is: build, run `npm start` (single Express process), and launch Chromium with lean flags (`--disable-gpu --process-per-site --renderer-process-limit=1 --disable-extensions --disable-background-networking --disable-sync --no-first-run --mute-audio`). Screenshots use `fullPage: true`, so sticky headers/fixed modals can look misplaced in tall screenshots — that is a capture artifact, not necessarily a UI bug (verify with bounding boxes / scroll probes).
- `npm run dev` server is `node --watch`; DB writes in the dashboard appear on browser refresh, not via websockets.

## Deployment (Vercel + Supabase, verified 2026-12-31)

- GitHub branch `main` deploys to Vercel. Vercel function entry: `api/index.js` → `server/app-pg.js` (`createPgApp(pool, { supabase })`), Postgres via `pg`, auth verification via Supabase `getUser(token)`.
- `vercel.json` rewrites `/api/(.*)` → `/api/index.js`, SPA fallback for non-API routes, and `functions["api/index.js"].includeFiles = "supabase/schema.sql"` so the SQL schema is bundled with the function.
- **2026-12-31 incident:** deployed site loaded but had no products and no dashboard because `api/index.js` and `server/app-pg.js` were untracked locally and never pushed to `main`; `vercel.json` pointed at a function that did not exist in the repo. Both are now committed. `.env.example` / `README.md` document required Vercel env vars.
- Vercel env vars required: `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`; `ADMIN_EMAILS` is required (or an admin user with `app_metadata.role = "admin"`) to use the dashboard/admin APIs. `DATABASE_URL` must use the pooler host and a percent-encoded database password (raw `@`/`/` break URL parsing); Session pooler uses port `5432`, Transaction pooler `6543`.
- `DATABASE_URL` on Vercel must be the Supabase **Session pooler** or **Transaction pooler** string (`aws-0-<region>.pooler.supabase.com`), not direct `db.<ref>.supabase.co` (IPv6-only; Vercel functions cannot reach it). Local `.env` now uses the Session pooler host on port `5432` with the password percent-encoded and connects from this machine (`SELECT 1` succeeded).
- `/api/health` on the pg app is exempt from the schema/seed bootstrap middleware and returns `200 {status:'ok',auth,database:'postgres'}` or `503 {status:'error',database:'error',code,message,hint?}` with a pooler hint for direct `*.supabase.co` hosts.
- Verified locally through the actual `api/index.js` handler against the Supabase DB: `/api/health` 200, `/api/products` 200 (7 seeded products), `/api/dashboard` 401 without a bearer token. Failure path verified with fake direct host → 503 + hint. `npm test` 66 pass, `npm run build` exit 0.
- `server/test/security-pg.test.js` covers Postgres route authorization wiring with a fake `pg` pool (unauthenticated/non-admin rejection, fail-closed, owner-only order detail, storefront public); full Postgres integration still relies on the manual handler/database checks above.

## Agent rules for this repo

- Do not claim auth, payment, or security features that do not exist; the app is explicitly a demo. Sign-in is a localStorage profile and payments are simulated statuses.
- When adding code, keep this file current with exact verified commands, entry points, routes, DB location, and startup/migration behavior.
- Keep dependencies minimal and avoid native modules when a built-in Node API works; prefer `node:sqlite` over native SQLite packages.
- Do not commit generated data or build artifacts: `data/`, `dist/`, `screenshots/`, `.superpowers/`, `*.log` are git-ignored.
- Update tests (`npm test`) and `npm run build` after changes; re-run a browser check for UI changes.
- Docs: `README.md` for users, `docs/superpowers/specs/2026-12-30-online-store-design.md` (design), `docs/superpowers/plans/2026-12-30-online-store-plan.md` (plan).
