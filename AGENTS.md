# Online Store / Order Tracker — Project Guide

## Current status (2026-12-30)

- Pre-implementation: this directory contains only `AGENTS.md`.
- No `package.json`, source code, tests, build config, or git repository exists yet.
- The architecture and commands below are **planned and not yet verified**. Update this file as soon as scaffolding and real scripts exist.

## Confirmed product requirements

- Demo online shopping website with an attractive storefront and an admin/seller dashboard.
- Products have name, image, category, **cost price, sale price, quantity in stock, and description**.
- Dashboard supports adding/managing products and viewing useful store information (sales, orders, stock).
- Sign-in asks for name/email only. **No passwords and no real authentication** — treat it as a demo profile, never as security.
- Shoppers can browse products, use a shopping cart, and check out with a delivery address and a selectable payment method. Payments are simulated; no real payment gateway is requested.
- Placed orders get an order ID and a trackable status timeline; customers can follow their orders and the dashboard can advance statuses.
- Frontend and backend must start together from one command (target: `npm run dev`).
- Data must persist across server restarts.
- `AGENTS.md` is written before application code. Keep it current.

## Planned stack (pending owner approval / implementation)

- **Frontend:** React + Vite, Tailwind CSS; routing plus cart/profile state.
- **Backend:** Express REST API in the same package/repository.
- **Database:** SQLite through Node's built-in `node:sqlite` (`DatabaseSync`), stored in a local data directory created at runtime. No external database service.
- **Dev entry point:** `npm run dev` should launch the API and Vite together (e.g. `concurrently`), with Vite proxying `/api` to Express.
- **Production entry point:** `npm run build` then `npm start`; Express serves the built frontend and API from one port.
- **Planned scripts (to verify after scaffolding):** `npm run dev`, `npm run build`, `npm start`, `npm test`.

## Environment facts (verified)

- Platform: Windows (`win32`), PowerShell shell. Workspace path contains spaces — quote paths.
- Node `v26.13.1`, npm `12.2.3`, git `2.56.1`.
- `node:sqlite` works on this machine (verified with an in-memory `DatabaseSync` database).
- PowerShell wraps native stderr in `NativeCommandError`; use `cmd /c ... 2>&1` or file redirection when exit codes/stderr matter.
- Not a git repository yet.

## Agent rules for this repo

- Do not claim auth, payment, or security features that do not exist; the app is explicitly a demo.
- When adding code, record the exact verified commands, app entry points, API routes, database file location, and any migration/startup behavior in this file.
- Keep dependencies minimal and avoid native modules when a built-in Node API works; prefer `node:sqlite` over native SQLite packages.
- Do not commit or document generated data files (`data/*.db`, build output) as source.
