# Lumina Online Store — Design

**Date:** 2026-12-30
**Status:** Approved by owner ("now start making the website")

## Why

The owner wants a complete, visually attractive online shopping demo in one repository: a storefront for shoppers, a dashboard for the seller, product management with cost/sale prices and stock, a cart, checkout with address and payment method, and order tracking. It must start with one command and keep its data between runs.

## Goals

- One shared store called **Lumina** with one seller/admin dashboard and a shopper storefront.
- Product fields: name, description, category, image, cost price, sale price, stock quantity.
- Dashboard with revenue/profit/order/stock stats, a 7-day sales chart, low-stock alerts, top products, product CRUD, and order status management.
- Demo sign-in with name + email only. No password and no real authentication.
- Cart drawer, checkout with delivery address and simulated payment method, order confirmation, and a visual tracking timeline.
- Frontend and API start together with `npm run dev`; data persists in local SQLite.

## Non-goals

- Real authentication, authorization, password recovery, or account security.
- Real payment processing, card storage, tax calculation, or multi-currency.
- Multi-vendor marketplaces, reviews, wishlists, coupons, or email notifications.

## Approaches considered

1. **Express API + Vite/React SPA, separate dev processes started by one command** (chosen). Simple, testable API, Node's built-in SQLite works without native modules, and `npm run dev` still gives a single entry point.
2. Next.js full-stack. Fewer processes, but heavier framework coupling and a less direct API test story for this small demo.
3. Single-process Vite middleware mode. Elegant single port, but more dev-server edge cases on Windows and no real benefit for the user.

## Architecture

- **Frontend:** React 19, React Router 7, Vite 8, Tailwind CSS 4, `lucide-react`, bundled variable fonts (Fraunces + Manrope).
- **Backend:** Express 5 REST API under `/api`, ES modules, Node 26 built-in `node:sqlite` (`DatabaseSync`).
- **Dev:** `npm run dev` runs the API (`node --watch server/index.js`, port 3001) and Vite (port 5173) via `concurrently`; Vite proxies `/api` to port 3001.
- **Production:** `npm run build` outputs `dist/`; `npm start` runs Express on port 3001 serving both `/api` and the built SPA.
- **Database:** `data/store.db` created on first start. Schema is created idempotently at startup. Seed products and sample orders only when the database is empty.

### Data model

- `products`: id, name, description, category, image_url, cost_price, sale_price, quantity, created_at, updated_at.
- `orders`: id, customer_name, customer_email, phone, address_line1, address_line2, city, state, postal_code, country, payment_method, payment_status, subtotal, shipping, total, status, created_at, updated_at.
- `order_items`: id, order_id, product_id, name, image_url, unit_price, cost_price, quantity, line_total.
- `order_events`: id, order_id, status, note, created_at.

Statuses: `placed → processing → shipped → out_for_delivery → delivered`; `placed` or `processing` may go to `cancelled`. All other transitions are rejected.

Business rules: free shipping at $75, otherwise $6.99. Prices and totals are rounded to cents. Orders are created in a transaction that validates stock, decrements stock, and snapshots item prices. Card/UPI/net banking are marked `paid` (simulated); cash on delivery is `pending`. Cancelled orders do not count toward revenue, profit, units sold, top products, or the sales chart.

### API

- `GET /api/health`
- `GET /api/products`, `GET /api/products/:id`, `POST /api/products`, `PUT /api/products/:id`, `DELETE /api/products/:id`
- `GET /api/orders?email=`, `GET /api/orders/:id`, `POST /api/orders`, `PATCH /api/orders/:id/status`
- `GET /api/dashboard`

Errors use `{ "error": "message" }` with 400 validation, 404 missing, 409 stock/status conflicts.

## Experience

- **Brand:** warm cream canvas, deep forest green, terracotta accent, Fraunces display serif + Manrope body. Rounded imagery, soft shadows, generous spacing, responsive from mobile to desktop.
- **Storefront (`/`):** announcement bar, sticky header, editorial hero, category filters, search and sort, product grid, trust strip, newsletter-style footer.
- **Product (`/product/:id`):** image, stock state, description, quantity stepper, add to cart / buy now, related products.
- **Sign-in modal:** name and email only, stored in `localStorage`. Required before adding to cart, checkout, and dashboard.
- **Cart drawer:** quantity controls, remove, subtotal, free-shipping progress, checkout link. Stored in `localStorage`.
- **Checkout (`/checkout`):** contact, delivery address, payment method cards, order summary, simulation notice, server-validated order placement.
- **Orders (`/orders`):** orders for the signed-in email with status and link to tracking.
- **Tracking (`/orders/:id`):** success banner after checkout, timeline with timestamps, items, payment, address.
- **Dashboard (`/dashboard`):** tabs for Overview, Products, Orders. Product create/edit modal (URL or uploaded image converted to a data URL), delete confirmation, order detail panel with next-status action.
