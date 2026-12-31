# CONTEXT — Lumina Order Tracker

Last updated: 2026-12-31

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
