import { createApp } from './app.js';
import { DEFAULT_DB_PATH, openDatabase } from './db.js';

const port = Number(process.env.PORT) || 3001;
const dbPath = process.env.DATABASE_PATH || DEFAULT_DB_PATH;

const db = openDatabase(dbPath, { seed: true });
const app = createApp(db);

const server = app.listen(port, () => {
  console.log(`[api] Lumina API running at http://localhost:${port}`);
  console.log('[api] Run `npm run dev` to open the storefront on http://localhost:5173');
});

function shutdown() {
  server.close(() => {
    try {
      db.close();
    } catch {
      // Database is already closed.
    }
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
