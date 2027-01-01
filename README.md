# Lumina — Demo Online Store

Lumina is a complete, full-stack **demo** shopping website: a warm, editorial storefront for shoppers, a seller dashboard for running the store, a persistent cart, a simulated checkout, and a visual order-tracking timeline.

> **Demo only.** By default local sign-in collects a name and email stored in this browser's `localStorage`. When Supabase Auth env vars are configured (as on the Vercel deployment), storefront sign-in uses Supabase email/password auth. The storefront, and a clearly labeled **read-only demo dashboard** built from synthetic data, are public. Real customer data and all administrative actions (product edits, order updates, settings) require a verified admin account (see [Admin access](#admin-access)). Checkout and payments are simulated; no card numbers are collected and no money moves.

---

## Quick start

Requirements: **Node.js 26+** (the project uses the built-in `node:sqlite` module — no native database package to compile) and npm.

```powershell
npm install
npm run dev
```

`npm run dev` starts both processes from one command:

- Storefront (Vite dev server): <http://localhost:5173>
- API (Express): <http://localhost:3001> — Vite proxies `/api` so the frontend can call it on the same origin.

On first start, the API creates `data/store.db` and seeds 7 products and 5 sample orders. Data persists across restarts.

### Production-style run

```powershell
npm run build
npm start
```

Express serves the built single-page app and the API together at <http://localhost:3001>. Deep links such as `/product/1`, `/orders/1`, and `/dashboard` work on refresh; unknown `/api/*` paths return JSON 404s and are never swallowed by the SPA fallback.

### Reset the demo data

Stop the server, delete the `data/` folder, and start again. The database is recreated and re-seeded automatically.

---

## Try the demo flow

1. **Browse** the storefront at `/` — search, filter by category, and sort the seven seeded products.
2. **Sign in** when you add something to the cart (or from the header) - with Supabase configured, use your email and password; without it, any name and valid-looking email work as a browser-only demo profile. Opening `/dashboard` requires an administrator sign-in.
3. **Add to cart** — the cart drawer lets you change quantities, remove items, see the subtotal, and watch the free-shipping progress bar.
4. **Check out** at `/checkout` — enter a delivery address, pick a payment method (card, UPI, net banking, or cash on delivery), and place the order.
5. **Track** the order at `/orders/:id` — a confirmation banner, progress timeline with timestamps, items, delivery address, payment summary, and tracking number. Your orders are listed at `/orders` for the email you signed in with.
6. **Open the dashboard** at `/dashboard` - requires an administrator account: Overview (revenue, profit, orders, pending orders, average order value, units sold, low stock, top products, 7-day sales chart, recent orders), Products (add/edit/delete with image URL or upload), Orders (filter/search, open an order, advance its status, or cancel it while it is still early), Customers, and Settings (save or reset demo data).

### Sample seeded orders

The seed data includes orders for five demo customers. To see those on the storefront's **My orders** page, sign in with the matching email:

| Customer | Email | Status | Payment |
| --- | --- | --- | --- |
| Maya Chen | `maya.chen@example.com` | Delivered | Card · Paid |
| Daniel Okafor | `daniel.okafor@example.com` | Shipped | UPI · Paid |
| Priya Sharma | `priya.sharma@example.com` | Processing | Cash on delivery · Pending |
| Lucas Meyer | `lucas.meyer@example.com` | Order placed | Card · Paid |
| Aisha Khan | `aisha.khan@example.com` | Cancelled | Net banking · Refunded |

The dashboard lists every order in the store to admin accounts. Seeded products: Aurora Wireless Headphones ($129.99), Halo Minimal Watch ($119.00), Prism Runner Sneakers ($74.50, low stock), Morning Ritual Coffee Mug ($24.00), Studio Arc Task Lamp ($58.00, low stock), Trailhead Everyday Backpack ($84.00), and Solstice Round Sunglasses ($39.50).

---

## What's included

**Storefront**

- Editorial home page with hero, spotlight panel, search, category filters, sorting, product grid with low-stock / sold-out badges, loading and error states, and empty states.
- Product detail page with stock state, quantity stepper, add to cart, buy-it-now, and related products.
- Login modal for shopper actions (add to cart, checkout) that need a profile. When Supabase auth is configured, storefront sign-in uses email and password.
- Cart drawer persisted in `localStorage` (`lumina.cart.v1`), with quantities capped at current stock.
- Checkout with contact details, delivery address, payment-method choices, an order summary, client-side validation, and server-side validation errors surfaced in the UI.
- Orders list and order-tracking page with a responsive horizontal (desktop) / vertical (mobile) timeline, event history, cancelled-order state, and post-checkout confirmation banner.

**Seller dashboard**

- **Public read-only demo:** anyone can open `/dashboard` without signing in. Visitors (and signed-in non-admin customers) see a prominent "Demo data · read only" banner and synthetic products, orders (`DEMO-…`), customers (`@demo.lumina.example`) and charts from `GET /api/demo/dashboard`. Demo orders open in a read-only detail view; add/edit/delete, order status changes and the Settings tab are unavailable. No real database records are shown. Tabs remain deep-linkable (`?tab=products`, `?tab=orders`, `?tab=customers`); `?tab=settings` is admin-only.
- **Admin mode:** sign in with a verified administrator account to load live store data and management controls, including the Settings tab. All dashboard actions (product add/edit/delete, order status changes, settings save/reset) are enforced as admin-only by the API.
- **Overview:** revenue, gross profit, orders, pending orders, average order value, units sold, product count, low-stock count, recent 7-day revenue/profit chart, low-stock alert list, top products by units sold, and the five most recent orders.
- **Products:** searchable/category-filterable table with cost price, sale price, per-unit margin, stock badge, live storefront preview in the form, add/edit modal (image URL, local `/images/...` path, or image upload up to 1.8 MB previewed immediately), and delete confirmation. Cost price is never shown on the storefront.
- **Orders:** status filter chips with counts, search by order code / customer / tracking number, order detail modal with full items, customer, address, payment summary and timeline, an action to advance to the next status, and a two-step cancel flow with the appropriate refund note.

**Demo constraints, stated plainly**

- **Access control:** the storefront (product list/detail and public store settings) and the synthetic read-only demo dashboard (`GET /api/demo/dashboard`) are public. Real dashboard data, the customer directory, order management, product mutations, settings writes and order status updates require an admin token; customers can only read their own orders (`GET /api/orders?email=<own email>` and `GET /api/orders/:id`). Storefront checkout (`POST /api/orders`) still requires sign-in when Supabase auth is configured. Administrative endpoints fail closed (`503`) when no auth provider is configured, and normal customers receive `403`. See [Admin access](#admin-access).
- Payments are simulated statuses. Card/UPI/net banking orders are marked `paid`; cash on delivery stays `pending`. No payment gateway or card data is involved.
- Cancelling an order while it is `placed` or `processing` marks the payment as `refunded` (if it was paid) and leaves its items out of dashboard performance metrics. **Stock is not returned automatically** when an order is cancelled — restock the product manually if needed.
- There is no tax calculation, multi-currency support, email delivery, or real shipping integration.
- Uploaded product images are converted to base64 data URLs and stored in the SQLite database. Keep uploads under 1.8 MB; the API rejects image values longer than 2.5 million characters and JSON bodies over 6 MB.

---

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the API (`node --watch server/index.js`, port 3001) and Vite dev server (port 5173) together with `concurrently`. |
| `npm run dev:server` | Starts only the API with file watching. |
| `npm run dev:client` | Starts only the Vite dev server. |
| `npm run build` | Builds the production frontend into `dist/`. |
| `npm start` | Starts Express on port 3001, serving the API and the built `dist/` frontend. Run `npm run build` first. |
| `npm test` | Runs the full test suite with `node --test` (API + frontend helper tests). |

### Environment variables

| Variable | Default | Used by |
| --- | --- | --- |
| `PORT` | `3001` | Express API / production server. The Vite proxy in `vite.config.js` points at 3001. |
| `DATABASE_PATH` | `data/store.db` | SQLite file path for the API. |

---

## Tech stack

- **Frontend:** React 19, Vite 8, React Router 7, Tailwind CSS 4, `lucide-react`, bundled variable fonts (Fraunces for display, Manrope for body).
- **Backend:** Express 5, ES modules, REST API under `/api`.
- **Database:** SQLite through Node's built-in `node:sqlite` (`DatabaseSync`) — no external database service or native module.
- **Tests:** `node:test` + Supertest for the API, `node:test` for cart/format helpers.
- **Dev tooling:** `concurrently`, `@vitejs/plugin-react`, `@tailwindcss/vite`.

---

## Project structure

```
server/
  index.js              Express entry point (PORT, DATABASE_PATH)
  app.js                createApp(db, { serveStatic }) wiring, API 404s, error handling, SPA fallback
  db.js                 openDatabase(): creates folder, schema, enables WAL/foreign keys, seeds when empty
  seed.js               7 seeded products + 5 seeded orders (only when products table is empty)
  demo-dashboard.js     Synthetic public demo dashboard payload (never reads the database)
  constants.js          statuses, allowed transitions, payment methods, shipping thresholds, categories
  validation.js         ApiError + product validation + image URL rules
  orders-service.js     order validation, creation transaction, status transitions, serialization
  routes/
    products.js         product CRUD
    orders.js           order list/get/create/status update
    dashboard.js        dashboard aggregation
  test/                 health, products, orders, dashboard API tests

src/
  main.jsx              React entry
  App.jsx               BrowserRouter, providers, routes, hash-scroll handling
  index.css             Tailwind v4 theme tokens, fonts, field styles, animations
  context/              AuthContext, CartContext, ToastContext (localStorage persistence)
  lib/                  api.js fetch wrapper, cart.js reducer/helpers, format.js, hooks.js, tests
  components/           Header, Footer, Logo, LoginModal, LoginGate, CartDrawer, ProductCard,
                        ProductImage, QuantityStepper, StatusBadge, ToastStack
  components/dashboard/ OverviewTab, ProductsTab, OrdersTab, ProductFormModal, OrderDetailModal, ConfirmDialog
  pages/                HomePage, ProductPage, CheckoutPage, OrdersPage, TrackingPage,
                        DashboardPage, NotFoundPage

public/images/seed/     seeded product photos
public/favicon.svg
docs/superpowers/       design spec and implementation plan
data/                   runtime SQLite database (git-ignored; created on first start)
dist/                   production build output (git-ignored)
screenshots/            local browser-smoke screenshots (git-ignored)
```

---

## API reference

All responses are JSON. Errors use `{ "error": "message" }` with status `400` (validation), `404` (missing resource), `409` (stock/status conflict), `413` (body too large), or `500` (unexpected server error).

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Returns `{ "status": "ok" }`. |
| `GET` | `/api/config` | Public runtime Supabase browser config `{ supabaseUrl, supabaseKey }`. |
| `GET` | `/api/demo/dashboard` | Public read-only demo payload `{ demo: true, notice, generatedAt, dashboard, products, orders, customers, settings }`. Synthetic data only — never queries the database or reads real orders, customers or products. |
| `GET` | `/api/products` | List all products, ordered by id. |
| `GET` | `/api/products/:id` | Get one product. |
| `POST` | `/api/products` | Create a product (`201`, **admin**). Requires `name` 2–100 chars, `description` 10–2000 chars, `category` 2–50 chars, `costPrice` 0–1,000,000, `salePrice` 0–1,000,000, integer `quantity` 0–1,000,000, optional `imageUrl`. |
| `PUT` | `/api/products/:id` | Replace a product's editable fields with the same validation (**admin**). |
| `DELETE` | `/api/products/:id` | Delete a product (`204`, **admin**). Existing order items keep their own snapshots. |
| `GET` | `/api/orders` | List orders newest first (**admin** for all orders). Normal customers must pass their own email as `?email=` and only see their own orders. |
| `GET` | `/api/orders/:id` | Get one order with items and events. Requires sign-in; allowed for an admin or the customer whose email placed the order. |
| `POST` | `/api/orders` | Place an order (`201`). Requires a Supabase bearer token when Supabase auth is configured (storefront checkout sign-in). Body: `customer {name, email}`, `address {line1, line2?, city, state, postalCode, country, phone}`, `paymentMethod` (`card` \| `upi` \| `netbanking` \| `cod`), `items: [{productId, quantity}]`. |
| `PATCH` | `/api/orders/:id/status` | Move an order forward with `{ "status": "..." }` (**admin**). |
| `GET` | `/api/dashboard` | Aggregated stats, 7-day sales, low stock, recent orders, and top products (**admin**). |
| `GET` | `/api/customers` | Customer directory and lifetime stats (**admin**). |
| `GET` | `/api/settings` | Store settings and defaults (public, needed by the storefront). |
| `PUT` | `/api/settings` | Update store settings (**admin**). |
| `POST` | `/api/settings/reset` | Reset all store data; requires body `{ "confirm": "DELETE" }` (**admin**, destructive). |

### Product shape

```json
{
  "id": 1,
  "name": "Aurora Wireless Headphones",
  "description": "…",
  "category": "Tech",
  "imageUrl": "/images/seed/headphones.jpg",
  "costPrice": 62,
  "salePrice": 129.99,
  "quantity": 24,
  "createdAt": "2026-12-30T…",
  "updatedAt": "2026-12-30T…"
}
```

### Order shape

```json
{
  "id": 6,
  "code": "ORD-0006",
  "trackingNumber": "LUM000006",
  "customer": { "name": "Alex Morgan", "email": "alex@example.com" },
  "address": {
    "line1": "42 Linden Lane",
    "line2": "Apt 3B",
    "city": "Brooklyn",
    "state": "NY",
    "postalCode": "11201",
    "country": "United States",
    "phone": "+1 555 010 2222"
  },
  "paymentMethod": "cod",
  "paymentStatus": "pending",
  "subtotal": 389.97,
  "shipping": 0,
  "total": 389.97,
  "status": "placed",
  "items": [
    {
      "id": 1,
      "productId": 1,
      "name": "Aurora Wireless Headphones",
      "imageUrl": "/images/seed/headphones.jpg",
      "unitPrice": 129.99,
      "quantity": 3,
      "lineTotal": 389.97
    }
  ],
  "events": [
    { "id": 1, "status": "placed", "note": "Order placed successfully.", "createdAt": "2026-12-30T…" }
  ],
  "createdAt": "2026-12-30T…",
  "updatedAt": "2026-12-30T…"
}
```

Cost prices are intentionally not included in order responses or any storefront response. Cost price appears only in product records used by the dashboard.

### Dashboard shape

```json
{
  "stats": {
    "totalRevenue": 501.98,
    "totalProfit": 287.99,
    "totalOrders": 4,
    "pendingOrders": 3,
    "totalProducts": 7,
    "lowStockCount": 2,
    "unitsSold": 7,
    "averageOrderValue": 125.5
  },
  "salesByDay": [{ "date": "2026-12-24", "label": "Thu", "revenue": 0, "profit": 0, "orders": 0 }],
  "lowStock": [],
  "recentOrders": [],
  "topProducts": [{ "productId": 1, "name": "Aurora Wireless Headphones", "imageUrl": "…", "unitsSold": 2, "revenue": 216.99 }]
}
```

`salesByDay` always covers the last seven UTC days (oldest first, zero-filled). Only order dates within that window contribute to the chart, while headline totals cover all non-cancelled orders. The seeded baseline figures above are for a freshly seeded database; they are illustrative because sample order timestamps are relative to first seed time.

`GET /api/demo/dashboard` returns the same `dashboard`, `products`, `orders` and `customers` shapes, synthesized in memory with `demo: true` and a `notice`. Demo orders use `DEMO-0001`-style codes, `DEMO0000001` tracking numbers, `@demo.lumina.example` emails and fictional addresses; they never include real database rows.

---

## Business rules

- **Shipping:** free when the order subtotal is at least **$75.00**; otherwise **$6.99**. All money is USD, rounded to cents. Prices, shipping, and totals are always recalculated on the server — the client's cart totals are display-only.
- **Payments (simulated):** `card`, `upi`, and `netbanking` orders are stored as `paid`; `cod` orders are stored as `pending`.
- **Stock:** placing an order validates every line inside a `BEGIN IMMEDIATE` transaction, rejects missing products (`404`) or insufficient stock (`409`) without changing anything, merges duplicate product lines, snapshots item name/image/price/cost, and decrements stock in the same transaction.
- **Order statuses:** `placed → processing → shipped → out_for_delivery → delivered`. Only `placed` and `processing` can go to `cancelled`. Any other transition (skipping, going backwards, editing a delivered or cancelled order) is rejected with `409`. Every change appends an event with a timestamp and note.
- **Cancellation:** cancelling a paid order changes `paymentStatus` to `refunded`; cash-on-delivery orders stay `pending`. Stock is not automatically returned.
- **Order identity:** display code `ORD-0001` is derived from the numeric id; tracking number `LUM000001` is derived from the same id.
- **Dashboard metrics:** cancelled orders are excluded from revenue, profit, orders count, pending count, units sold, average order value, top products, and the sales chart. Low stock means quantity ≤ 5; the low-stock list shows up to five products ordered by lowest stock.

---

## Data & persistence

- SQLite file: `data/store.db` (plus `-wal`/`-shm` files while WAL mode is active), created automatically on first API start.
- Tables: `products`, `orders`, `order_items`, `order_events`, created idempotently with `CREATE TABLE IF NOT EXISTS`; indexes on order email, order items, and order events.
- Schema is created at startup and there is no separate migration runner for this demo. Seeding runs only when the `products` table is empty; seeding also adds the sample orders only if the `orders` table is empty.
- Product and order data lives in SQLite, so it survives stopping and restarting the server. The cart and demo profile live in the browser's `localStorage` under `lumina.cart.v1` and `lumina.user.v1`.
- Never commit `data/`, `dist/`, `screenshots/`, or `.superpowers/`; they are listed in `.gitignore`.

---

## Testing

```powershell
npm test
```

The suite uses Node's built-in test runner:

- `server/test/health.test.js` — health endpoint.
- `server/test/products.test.js` — listing, fetching, creating, validation failures, uploaded PNG data URLs, updating, deleting, malformed JSON.
- `server/test/orders.test.js` — stock decrements, server-computed totals and free-shipping threshold, line snapshots, paid/pending payment statuses, rollback on insufficient stock/missing product, duplicate item merging, validation, email filtering, status transitions, rejected transitions.
- `server/test/dashboard.test.js` — cancelled orders excluded, 7-day zero-filled chart, low-stock list, top products, stats.
- `server/test/security.test.js` / `server/test/security-pg.test.js` — unauthenticated and non-admin API requests are rejected (`401`/`403`), admin operations work, customers only see their own orders, storefront stays public, and admin routes fail closed when auth is not configured.
- `src/lib/cart.test.js` — cart reducer, stock clamping, normalization, totals.
- `src/lib/format.test.js` — money formatting, order code format, label coverage.

The test suite uses in-memory SQLite databases and does not touch `data/store.db`.

### Browser smoke check

A Playwright smoke script was run against the live dev server during the final verification (not part of the automated test suite because it depends on a local Playwright installation). It covers: browsing/filtering, sign-in gating, cart drawer quantities, checkout validation and order placement, the post-checkout and order-history pages, dashboard stats, product add with uploaded image, edit (switching to a URL image), delete, advancing an order through every status, cancelling a paid order and confirming the refund, mobile layouts without horizontal overflow, and the 404 page. Screenshots from that run are stored in the git-ignored `screenshots/` folder.

---

## Deploying (Vercel + Supabase)

The repo is set up to deploy on Vercel with Supabase for Auth and Postgres in production:

- `api/index.js` is the Vercel serverless function; it runs the Postgres-backed API in `server/app-pg.js`.
- `vercel.json` rewrites `/api/*` to `api/index.js` and bundles `supabase/schema.sql` with the function. Tables are created and seeded on the first API request.
- Local development keeps using SQLite (`server/index.js`) unless you run `node server/setup-supabase.js`.

**Required Vercel Project Settings → Environment Variables** (set for Production and Preview, then redeploy so the `VITE_` values are baked into the build):

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Supabase Postgres connection string. **Use the Supabase "Session pooler" or "Transaction pooler" string** (`aws-0-<region>.pooler.supabase.com`), not the direct `db.<ref>.supabase.co` host — the direct host is IPv6-only and unreachable from Vercel functions. |
| `SUPABASE_URL` | Supabase project URL used by the API to verify auth tokens. |
| `SUPABASE_PUBLISHABLE_KEY` | Supabase publishable (anon) key used by the API. |
| `VITE_SUPABASE_URL` | Same project URL, baked into the browser build. |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Same publishable key, baked into the browser build. |
| `ADMIN_EMAILS` | Comma-separated, case-insensitive list of **verified** Supabase account emails allowed to use the live admin dashboard and admin APIs. Without an admin grant (this variable or `app_metadata.role = "admin"`), live admin data and management are denied (the public read-only demo remains available). |

### Admin access

Real dashboard data and all admin APIs verify the Supabase bearer token on every request and then require an admin grant (the public `/dashboard` demo page and `GET /api/demo/dashboard` use synthetic data only and require no token):

- `app_metadata.role = "admin"` on the Supabase user (trusted: `app_metadata` can only be changed with the service-role key, never by the user), **or**
- the user's **confirmed** email (`email_confirmed_at` set) is listed in the server-only `ADMIN_EMAILS` environment variable.

Normal customer accounts receive `403 Admin access required`. Signed-out requests receive `401`. If Supabase auth is not configured, protected endpoints return `503` (fail closed). Never use `user_metadata` for admin roles because users can edit it themselves.

Admin accounts are created in Supabase Auth, then granted admin access with either a verified `ADMIN_EMAILS` match or `app_metadata.role = "admin"`. In local development with the SQLite server, configure `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` in `.env` if you want to load the live admin dashboard or customer order history; without Supabase Auth, the public storefront and read-only demo dashboard still load, while those protected endpoints stay closed (`503`).

**Password characters in `DATABASE_URL`:** percent-encode the database password before putting it in the URL. For example, `p@ss/word` must be written as `p%40ss%2Fword`. The URL shape is:

```text
postgresql://postgres.<project-ref>:<URL-encoded-password>@aws-0-<region>.pooler.supabase.com:5432/postgres
```

Use port `5432` for the Session pooler (recommended for this app) or `6543` for the Transaction pooler. A raw `@` or `/` in the password creates extra `@` separators and makes the URL fail to parse.

To check a deployment, open `https://<your-deployment>/api/health`. It should return
`{"status":"ok","auth":"supabase","database":"postgres"}`. If it returns `503` with
`database: "error"`, the message/code/hint describes the database failure.

> `api/index.js` and `server/app-pg.js` must be committed to the branch Vercel deploys from; if they are missing from the repo, `/api/*` has no function behind it and the storefront loads with no products or dashboard.

---

## Design & planning docs

- Design spec: `docs/superpowers/specs/2026-12-30-online-store-design.md`
- Implementation plan: `docs/superpowers/plans/2026-12-30-online-store-plan.md`

## License

Private demo project. Seed product photos are included in `public/images/seed/` for the demo.
