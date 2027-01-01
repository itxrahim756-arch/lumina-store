import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { createCustomersRouter } from './routes/customers.js';
import { createDashboardRouter } from './routes/dashboard.js';
import { createOrdersRouter } from './routes/orders.js';
import { createProductsRouter } from './routes/products.js';
import { createSettingsRouter } from './routes/settings.js';
import { getDemoDashboard } from './demo-dashboard.js';
import { createAuthMiddleware, getPublicSupabaseConfig } from './supabase.js';
import { ApiError } from './validation.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.resolve(__dirname, '..', 'dist');

export function createApp(db, { serveStatic = true, supabase = null, pgPool = null } = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '6mb' }));

  const requireAuth = createAuthMiddleware(supabase);
  const requireUser = createAuthMiddleware(supabase, { failClosed: true });
  const requireAdmin = createAuthMiddleware(supabase, { requireAdmin: true });

  app.get('/api/health', async (req, res) => {
    let postgres = 'not_configured';
    if (pgPool) {
      try {
        await pgPool.query('SELECT 1');
        postgres = 'connected';
      } catch {
        postgres = 'error';
      }
    }
    res.json({
      status: 'ok',
      auth: supabase ? 'supabase' : 'demo',
      database: pgPool ? postgres : 'sqlite',
    });
  });
  app.get('/api/config', (req, res) => {
    res.json(getPublicSupabaseConfig());
  });
  // Public, read-only demo dashboard. Synthesized in code; never reads real data.
  app.get('/api/demo/dashboard', (req, res) => {
    res.json(getDemoDashboard());
  });
  app.use('/api/products', createProductsRouter(db, { requireAdmin }));
  app.use('/api/orders', createOrdersRouter(db, { requireAuth, requireUser, requireAdmin }));
  app.use('/api/dashboard', createDashboardRouter(db, { requireAdmin }));
  app.use('/api/customers', createCustomersRouter(db, { requireAdmin }));
  app.use('/api/settings', createSettingsRouter(db, { requireAdmin }));

  if (serveStatic && fs.existsSync(path.join(distDir, 'index.html'))) {
    app.use(express.static(distDir));
    app.use((req, res, next) => {
      if (req.method === 'GET' && !req.path.startsWith('/api')) {
        return res.sendFile(path.join(distDir, 'index.html'));
      }
      return next();
    });
  }

  app.use('/api', (req, res) => {
    res.status(404).json({ error: 'Not found' });
  });

  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (res.headersSent) return next(err);
    if (err instanceof ApiError) {
      return res.status(err.status).json({ error: err.message });
    }
    if (err.type === 'entity.too.large') {
      return res.status(413).json({ error: 'Request is too large. Try a smaller image.' });
    }
    if (err instanceof SyntaxError && 'body' in err) {
      return res.status(400).json({ error: 'Invalid JSON body' });
    }
    console.error(err);
    return res.status(500).json({ error: 'Something went wrong on the server' });
  });

  return app;
}
