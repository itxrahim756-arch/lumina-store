# Lumina Online Store Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Build a complete demo online store with storefront, cart, simulated sign-in and checkout, order tracking, and an admin dashboard in one runnable project.

**Architecture:** React/Vite SPA served alongside an Express API; SQLite through Node's built-in `node:sqlite`. `npm run dev` runs both processes; `npm start` serves the built SPA and API from one Express server.

**Tech Stack:** React 19, React Router 7, Vite 8, Tailwind CSS 4, Express 5, Node 26 `node:sqlite`, `node:test` + Supertest, lucide-react, Fraunces + Manrope variable fonts.

**Spec:** `docs/superpowers/specs/2026-12-30-online-store-design.md`

## Global Constraints

- No real auth or payment gateway; UI and docs must label them as demos.
- Product inputs: name, description, category, image, cost price, sale price, quantity.
- Free shipping at $75; otherwise $6.99; totals rounded to cents.
- Order statuses: placed, processing, shipped, out_for_delivery, delivered, cancelled; only forward transitions plus cancel from placed/processing.
- One-command startup: `npm run dev`; production: `npm run build && npm start`.
- Database persists at `data/store.db`; never commit database files or build output.
- Windows host; commands must work in PowerShell.

## Review Focus

- Order placement with insufficient stock, missing products, duplicate line items, or invalid address/payment must fail cleanly and leave stock untouched.
- Cart quantities at or beyond stock, and stock changed between adding to cart and checkout, must show a clear error without losing the cart.
- Refreshing on `/product/:id`, `/orders/:id`, or `/dashboard` must work in production (SPA fallback) without capturing `/api` routes.
- Invalid status transitions and cancelled orders must not corrupt tracking or revenue metrics.
- Large uploaded images / broken image URLs must degrade gracefully (size limit, fallback visual) without breaking the product form.

---

### Task 1: Project scaffold, database, seed, health check

**Files:** `package.json`, `.gitignore`, `vite.config.js`, `index.html`, `server/db.js`, `server/seed.js`, `server/app.js`, `server/index.js`, `server/test/health.test.js`, `src/main.jsx`, `src/App.jsx`, `src/index.css`

**Interfaces:**
- `openDatabase(filename = 'data/store.db', { seed = true } = {}) → DatabaseSync` — creates directory/schema, seeds when empty.
- `createApp(db, { serveStatic = true } = {}) → express.Express`
- `GET /api/health → { status: 'ok' }`

- [ ] Write failing health test using Supertest with an in-memory database; it expects 200 and `{ status: 'ok' }`.
- [ ] Add `package.json` scripts (`dev`, `dev:server`, `dev:client`, `build`, `start`, `test`), install dependencies, create Vite/Tailwind config and DB/schema/seed modules.
- [ ] Run `npm test`; health test passes.
- [ ] Add minimal React entry point and verify `npm run build`; then commit.

### Task 2: Products API

**Files:** `server/validation.js`, `server/routes/products.js`, `server/test/products.test.js`

**Interfaces:**
- `Product = { id, name, description, category, imageUrl, costPrice, salePrice, quantity, createdAt, updatedAt }`
- CRUD at `/api/products`; 201 on create, 204 on delete, `{ products }` / `{ product }` elsewhere.
- `validateProduct(body) → { ok, value?, error? }` requiring name 2–100, description 10–2000, category 2–50, finite non-negative prices, integer quantity 0–1,000,000, and optional http(s)/data:image/`/images/` image URL within 2.5M chars.

- [ ] Write failing tests: seeded list, get by id/404, create valid, reject missing/invalid fields, update, delete, and out-of-range values.
- [ ] Implement validation and routes; run `npm test`; commit.

### Task 3: Orders and tracking API

**Files:** `server/orders-service.js`, `server/routes/orders.js`, `server/test/orders.test.js`

**Interfaces:**
- `createOrder(db, payload) → order` (throws `ApiError(status, message)`).
- `listOrders(db, { email } = {}) → order[]`, `getOrder(db, id) → order | undefined`.
- `updateOrderStatus(db, id, status) → order`.
- Order shape: `{ id, code, trackingNumber, customer, address, paymentMethod, paymentStatus, subtotal, shipping, total, status, items, events, createdAt, updatedAt }`.

- [ ] Write failing tests for: order creation decrements stock, server-computed totals and free-shipping threshold, line snapshot, initial event, `paid` vs `pending` payment status, insufficient stock and missing product rollback, duplicate items merge, validation errors, email filtering, 404, valid/advancing statuses with events, invalid/skipped transitions.
- [ ] Implement service and routes; run `npm test`; commit.

### Task 4: Dashboard API

**Files:** `server/routes/dashboard.js`, `server/test/dashboard.test.js`

**Interfaces:**
- `GET /api/dashboard → { stats, salesByDay, lowStock, recentOrders, topProducts }`
- Stats: `totalRevenue`, `totalProfit`, `totalOrders`, `pendingOrders`, `totalProducts`, `lowStockCount`, `unitsSold`, `averageOrderValue`.
- `salesByDay`: last 7 UTC days, zero-filled, each `{ date, label, revenue, profit, orders }`.
- Low stock means quantity ≤ 5. Cancelled orders excluded from performance metrics.

- [ ] Write failing tests with mixed statuses and dates: cancelled excluded, chart zero-filled, low-stock list correct, top products aggregated.
- [ ] Implement route; run `npm test`; commit.

### Task 5: Frontend foundation

**Files:** `src/lib/format.js`, `src/lib/cart.js`, `src/lib/api.js`, `src/lib/cart.test.js`, `src/lib/format.test.js`, `src/context/AuthContext.jsx`, `src/context/CartContext.jsx`, `src/context/ToastContext.jsx`, `src/components/Header.jsx`, `Footer.jsx`, `LoginModal.jsx`, `CartDrawer.jsx`, `ProductImage.jsx`, `ToastStack.jsx`, `src/index.css`

**Interfaces:**
- `cartReducer(state, action)` for add/remove/setQuantity/clear; max quantity bounded by line `stock`; pure and tested.
- `formatMoney(value)`, `formatDate(iso)`, `orderCode(id)`.
- `api.get/post/put/patch/del` throwing `Error` with server message.
- Contexts: `useAuth()` → `{ user, signIn({name,email}), signOut, requireAuth(action), loginOpen, closeLogin }`; `useCart()` → `{ items, addItem(product, qty), setQuantity, removeItem, clearCart, count, subtotal, open, setOpen }`; `useToast()` → `{ toast(message, tone) }`.

- [ ] Write failing unit tests for reducer/format helpers; run `npm test` to see them fail.
- [ ] Implement helpers, contexts, header/footer/cart drawer/login modal/styled shell; tests pass; commit.

### Task 6: Storefront (home + product detail)

**Files:** `src/pages/HomePage.jsx`, `src/pages/ProductPage.jsx`, `src/components/ProductCard.jsx`, `src/components/QuantityStepper.jsx`, `src/components/StatusBadge.jsx`, `src/App.jsx`

**Interfaces:** routes `/` and `/product/:id`.

- [ ] Implement hero, category/search/sort controls, product grid with add-to-cart (login-gated), product detail with stock state, quantity, buy-now, related products, loading/error/empty states.
- [ ] Verify `npm run build`; commit.

### Task 7: Checkout, orders list, and tracking pages

**Files:** `src/pages/CheckoutPage.jsx`, `src/pages/OrdersPage.jsx`, `src/pages/TrackingPage.jsx`, `src/App.jsx`

**Interfaces:** routes `/checkout`, `/orders`, `/orders/:id`; `POST /api/orders`; `GET /api/orders?email=`; `GET /api/orders/:id`.

- [ ] Implement login-gated checkout form with address + payment selection, client validation, server error display, order summary, empty-cart state, success redirect.
- [ ] Implement My Orders list and tracking page with horizontal/vertical status timeline, cancelled state, event timestamps, item/address/payment summaries, not-found state.
- [ ] Verify `npm run build`; commit.

### Task 8: Admin dashboard

**Files:** `src/pages/DashboardPage.jsx`, `src/components/dashboard/OverviewTab.jsx`, `ProductsTab.jsx`, `OrdersTab.jsx`, `ProductFormModal.jsx`, `OrderDetailModal.jsx`, `ConfirmDialog.jsx`

**Interfaces:** route `/dashboard`; consumes products, orders, dashboard APIs.

- [ ] Implement login-gated dashboard shell and tabs, stat cards, 7-day chart, low-stock and top-product lists, recent orders.
- [ ] Implement product table with add/edit modal (image URL/upload preview, cost/sale/stock/description validation), delete confirmation.
- [ ] Implement orders table with status filter, order detail modal, advance-status and cancel actions, refresh after mutation.
- [ ] Verify `npm run build`; commit.

### Task 9: End-to-end verification, docs, AGENTS.md

**Files:** `AGENTS.md`, `README.md`, optional `tests/e2e` / browser smoke artifacts.

- [ ] Run full `npm test` and `npm run build`.
- [ ] Start `npm run dev`; verify both servers, health, seeded storefront, login, add-to-cart, checkout, tracking, dashboard product CRUD and status progression in a real browser or HTTP + Playwright smoke. Capture screenshots for visual review.
- [ ] Check production `npm start` serves SPA routes and API.
- [ ] Update `AGENTS.md` with verified commands, entry points, DB location, and quirks; write README with setup and demo flow; commit final state.

## Self-review

- Spec coverage: product fields and CRUD (Tasks 2, 8), dashboard (Tasks 4, 8), login/cart/checkout/address/payment (Tasks 5–7), tracking (Tasks 3, 7), one-command startup and persistence (Tasks 1, 9).
- Type consistency: camelCase API fields map from snake_case DB columns in one place per resource; `order.code` / `trackingNumber` are derived consistently in the orders service.
- Review focus items each have a test in Tasks 2–4 or a verification step in Task 9.
