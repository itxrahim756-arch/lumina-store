import express from 'express';
import {
  DEFAULT_SETTINGS,
  FREE_SHIPPING_THRESHOLD_CENTS,
  ORDER_STATUSES,
  PAYMENT_METHODS,
  SHIPPING_FEE_CENTS,
  STATUS_NOTES,
  STATUS_TRANSITIONS,
} from './constants.js';
import { getDemoDashboard } from './demo-dashboard.js';
import { validateSettingsPatch, SETTING_KEYS } from './settings.js';
import {
  applySupabaseSchema,
  createAuthMiddleware,
  getPublicSupabaseConfig,
  isAdminUser,
} from './supabase.js';
import { ApiError, isPlainObject, validateProduct } from './validation.js';

const toCents = (amount) => Math.round((Number(amount) + Number.EPSILON) * 100);
const toMoney = (cents) => Math.round(cents) / 100;
const orderCode = (id) => `ORD-${String(id).padStart(4, '0')}`;
const trackingNumber = (id) => `LUM${String(id).padStart(6, '0')}`;
const DAY_MS = 86400000;
const PENDING_STATUSES = ['placed', 'processing', 'shipped', 'out_for_delivery'];

const SEED_PRODUCTS = [
  {
    name: 'Aurora Wireless Headphones',
    description:
      'Immersive over-ear headphones with plush memory-foam cushions, warm balanced sound and up to 36 hours of battery life. Made for long workdays and slow weekends.',
    category: 'Tech',
    imageUrl: '/images/seed/headphones.jpg',
    costPrice: 62,
    salePrice: 129.99,
    quantity: 24,
  },
  {
    name: 'Halo Minimal Watch',
    description:
      'A clean, everyday timepiece with a brushed silver case, soft silicone strap and understated dial. Light on the wrist and easy to pair with anything.',
    category: 'Accessories',
    imageUrl: '/images/seed/watch.jpg',
    costPrice: 48,
    salePrice: 119,
    quantity: 16,
  },
  {
    name: 'Prism Runner Sneakers',
    description:
      'Playful color-block trainers with a cushioned sole and breathable upper. Built for city strolls, weekend escapes and everything in between.',
    category: 'Fashion',
    imageUrl: '/images/seed/sneakers.jpg',
    costPrice: 28,
    salePrice: 74.5,
    quantity: 4,
  },
  {
    name: 'Morning Ritual Coffee Mug',
    description:
      'A generous stoneware mug with a comfortable handle and satin glaze. Holds just the right amount of coffee for a slow, unhurried morning.',
    category: 'Home',
    imageUrl: '/images/seed/coffee.jpg',
    costPrice: 9.5,
    salePrice: 24,
    quantity: 32,
  },
  {
    name: 'Studio Arc Task Lamp',
    description:
      'A powder-coated metal task lamp with a wide dome shade and an adjustable arm. Casts a focused pool of light on your desk, bookshelf or bedside table.',
    category: 'Home',
    imageUrl: '/images/seed/lamp.jpg',
    costPrice: 21,
    salePrice: 58,
    quantity: 3,
  },
  {
    name: 'Trailhead Everyday Backpack',
    description:
      'A thoughtfully organized daypack with a padded laptop sleeve, water-bottle pocket and durable canvas shell. At home on the commute or the trail.',
    category: 'Accessories',
    imageUrl: '/images/seed/backpack.jpg',
    costPrice: 36,
    salePrice: 84,
    quantity: 9,
  },
  {
    name: 'Solstice Round Sunglasses',
    description:
      'Retro round frames with UV400 lenses and a lightweight, comfortable fit. A small dose of sunshine for bright days and long drives.',
    category: 'Fashion',
    imageUrl: '/images/seed/sunglasses.jpg',
    costPrice: 14,
    salePrice: 39.5,
    quantity: 21,
  },
];

const iso = (val) => (val instanceof Date ? val.toISOString() : String(val));

function serializeProduct(row) {
  return {
    id: Number(row.id),
    name: row.name,
    description: row.description,
    category: row.category,
    imageUrl: row.image_url,
    costPrice: Number(row.cost_price),
    salePrice: Number(row.sale_price),
    quantity: Number(row.quantity),
    createdAt: iso(row.created_at),
    updatedAt: iso(row.updated_at),
  };
}

function parseId(raw, label) {
  if (!/^\d+$/.test(String(raw))) throw new ApiError(400, `Invalid ${label} id`);
  const id = Number(raw);
  if (!Number.isSafeInteger(id) || id < 1) throw new ApiError(400, `Invalid ${label} id`);
  return id;
}

function requiredText(value, label, max) {
  const text = typeof value === 'string' ? value.trim() : '';
  if (!text) throw new ApiError(400, `${label} is required`);
  if (text.length > max) throw new ApiError(400, `${label} must be ${max} characters or fewer`);
  return text;
}

function validatePhone(raw) {
  const phone = typeof raw === 'string' ? raw.trim() : '';
  const digits = phone.replace(/\D/g, '');
  if (
    !phone ||
    !/^[+\d][\d\s().-]*$/.test(phone) ||
    phone.length > 25 ||
    digits.length < 7 ||
    digits.length > 15
  ) {
    throw new ApiError(400, 'A valid phone number is required');
  }
  return phone;
}

function validateOrderPayload(payload) {
  if (!isPlainObject(payload)) throw new ApiError(400, 'Request body must be a JSON object');
  const customer = isPlainObject(payload.customer) ? payload.customer : {};
  const name = typeof customer.name === 'string' ? customer.name.trim() : '';
  if (name.length < 2 || name.length > 100) {
    throw new ApiError(400, 'Customer name must be between 2 and 100 characters');
  }
  const email = typeof customer.email === 'string' ? customer.email.trim() : '';
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new ApiError(400, 'A valid email address is required');
  }
  const address = isPlainObject(payload.address) ? payload.address : {};
  const line1 = requiredText(address.line1, 'Address line 1', 150);
  let line2 = '';
  if (address.line2 !== undefined && address.line2 !== null) {
    if (typeof address.line2 !== 'string') throw new ApiError(400, 'Address line 2 must be text');
    line2 = address.line2.trim();
    if (line2.length > 150) throw new ApiError(400, 'Address line 2 must be 150 characters or fewer');
  }
  const city = requiredText(address.city, 'City', 100);
  const state = requiredText(address.state, 'State', 100);
  const postalCode = requiredText(address.postalCode, 'Postal code', 20);
  const country = requiredText(address.country, 'Country', 80);
  const phone = validatePhone(address.phone);
  const paymentMethod =
    typeof payload.paymentMethod === 'string' ? payload.paymentMethod.trim().toLowerCase() : '';
  if (!PAYMENT_METHODS.includes(paymentMethod)) throw new ApiError(400, 'Unsupported payment method');
  if (!Array.isArray(payload.items) || payload.items.length === 0) {
    throw new ApiError(400, 'Order must contain at least one item');
  }
  if (payload.items.length > 50) throw new ApiError(400, 'Order cannot contain more than 50 items');
  const merged = new Map();
  for (const item of payload.items) {
    if (!isPlainObject(item)) throw new ApiError(400, 'Each order item must be an object');
    const productId =
      typeof item.productId === 'number'
        ? item.productId
        : typeof item.productId === 'string' && /^\d+$/.test(item.productId.trim())
          ? Number(item.productId.trim())
          : NaN;
    if (!Number.isInteger(productId) || productId < 1) {
      throw new ApiError(400, 'Each item needs a valid product id');
    }
    const quantity =
      typeof item.quantity === 'number'
        ? item.quantity
        : typeof item.quantity === 'string' && /^\d+$/.test(item.quantity.trim())
          ? Number(item.quantity.trim())
          : NaN;
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 99) {
      throw new ApiError(400, 'Item quantity must be a whole number between 1 and 99');
    }
    const nextQty = (merged.get(productId) ?? 0) + quantity;
    if (nextQty > 99) throw new ApiError(400, 'Item quantity must be a whole number between 1 and 99');
    merged.set(productId, nextQty);
  }
  return {
    customer: { name, email },
    address: { line1, line2, city, state, postalCode, country, phone },
    paymentMethod,
    items: [...merged.entries()].map(([productId, quantity]) => ({ productId, quantity })),
  };
}

export async function getPgSettings(pool) {
  const settings = { ...DEFAULT_SETTINGS };
  const { rows } = await pool.query('SELECT key, value FROM settings');
  for (const row of rows) {
    if (!(row.key in DEFAULT_SETTINGS)) continue;
    try {
      const value = JSON.parse(row.value);
      if (typeof value === typeof DEFAULT_SETTINGS[row.key]) settings[row.key] = value;
    } catch {
      // Ignore corrupt rows.
    }
  }
  return settings;
}

export async function seedPgDatabase(pool) {
  const skipRes = await pool.query("SELECT value FROM settings WHERE key = 'skip_seed'");
  if (skipRes.rows[0]?.value === 'true') return;
  const countRes = await pool.query('SELECT COUNT(*)::int AS count FROM products');
  if (countRes.rows[0].count > 0) return;

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const now = new Date().toISOString();
    const productIds = {};
    for (const p of SEED_PRODUCTS) {
      const res = await client.query(
        `INSERT INTO products (name, description, category, image_url, cost_price, sale_price, quantity, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING id`,
        [p.name, p.description, p.category, p.imageUrl, p.costPrice, p.salePrice, p.quantity, now, now]
      );
      productIds[p.name] = Number(res.rows[0].id);
    }
    const orderCount = await client.query('SELECT COUNT(*)::int AS count FROM orders');
    if (orderCount.rows[0].count === 0) {
      const daysAgo = (days, hours = 0) =>
        new Date(Date.now() - days * DAY_MS - hours * 3600000).toISOString();
      const seedOrders = [
        {
          customer: { name: 'Maya Chen', email: 'maya.chen@example.com', phone: '555-0101' },
          address: { line1: '18 Willow Lane', line2: 'Apt 4B', city: 'Portland', state: 'OR', postalCode: '97205', country: 'United States' },
          paymentMethod: 'card', paymentStatus: 'paid', status: 'delivered', createdAt: daysAgo(5, 1),
          events: [['placed', 5, 1], ['processing', 4, 20], ['shipped', 3, 18], ['out_for_delivery', 1, 8], ['delivered', 0, 6]],
          items: [{ index: 0, quantity: 1 }, { index: 3, quantity: 2 }],
        },
        {
          customer: { name: 'Daniel Okafor', email: 'daniel.okafor@example.com', phone: '555-0102' },
          address: { line1: '72 Maple Street', line2: '', city: 'Austin', state: 'TX', postalCode: '78701', country: 'United States' },
          paymentMethod: 'upi', paymentStatus: 'paid', status: 'shipped', createdAt: daysAgo(3, 2),
          events: [['placed', 3, 2], ['processing', 2, 21], ['shipped', 1, 6]],
          items: [{ index: 2, quantity: 1 }],
        },
        {
          customer: { name: 'Priya Sharma', email: 'priya.sharma@example.com', phone: '555-0103' },
          address: { line1: '44 Cedar Court', line2: '', city: 'Jersey City', state: 'NJ', postalCode: '07302', country: 'United States' },
          paymentMethod: 'cod', paymentStatus: 'pending', status: 'processing', createdAt: daysAgo(1, 3),
          events: [['placed', 1, 3], ['processing', 0, 20]],
          items: [{ index: 1, quantity: 1 }, { index: 6, quantity: 1 }],
        },
        {
          customer: { name: 'Lucas Meyer', email: 'lucas.meyer@example.com', phone: '555-0104' },
          address: { line1: '901 Pine Avenue', line2: 'Unit 12', city: 'Denver', state: 'CO', postalCode: '80202', country: 'United States' },
          paymentMethod: 'card', paymentStatus: 'paid', status: 'placed', createdAt: daysAgo(0, 4),
          events: [['placed', 0, 4]],
          items: [{ index: 5, quantity: 1 }],
        },
        {
          customer: { name: 'Aisha Khan', email: 'aisha.khan@example.com', phone: '555-0105' },
          address: { line1: '27 Birch Road', line2: '', city: 'Chicago', state: 'IL', postalCode: '60601', country: 'United States' },
          paymentMethod: 'netbanking', paymentStatus: 'refunded', status: 'cancelled', createdAt: daysAgo(2, 5),
          events: [['placed', 2, 5], ['cancelled', 2, 1]],
          items: [{ index: 4, quantity: 1 }],
        },
      ];
      for (const order of seedOrders) {
        let subtotalCents = 0;
        const lines = order.items.map(({ index, quantity }) => {
          const p = SEED_PRODUCTS[index];
          const unitCents = Math.round(p.salePrice * 100);
          const lineCents = unitCents * quantity;
          subtotalCents += lineCents;
          return { p, quantity, unitCents, lineCents };
        });
        const shippingCents = subtotalCents >= FREE_SHIPPING_THRESHOLD_CENTS ? 0 : SHIPPING_FEE_CENTS;
        const last = order.events[order.events.length - 1];
        const ordRes = await client.query(
          `INSERT INTO orders (
            customer_name, customer_email, phone, address_line1, address_line2, city, state,
            postal_code, country, payment_method, payment_status, subtotal, shipping, total,
            status, created_at, updated_at
          ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17) RETURNING id`,
          [
            order.customer.name, order.customer.email, order.customer.phone,
            order.address.line1, order.address.line2, order.address.city, order.address.state,
            order.address.postalCode, order.address.country, order.paymentMethod, order.paymentStatus,
            toMoney(subtotalCents), toMoney(shippingCents), toMoney(subtotalCents + shippingCents),
            order.status, order.createdAt, daysAgo(last[1], last[2]),
          ]
        );
        const orderId = Number(ordRes.rows[0].id);
        for (const l of lines) {
          await client.query(
            `INSERT INTO order_items (order_id, product_id, name, image_url, unit_price, cost_price, quantity, line_total)
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
            [orderId, productIds[l.p.name], l.p.name, l.p.imageUrl, toMoney(l.unitCents), l.p.costPrice, l.quantity, toMoney(l.lineCents)]
          );
        }
        for (const [status, days, hours] of order.events) {
          await client.query(
            'INSERT INTO order_events (order_id, status, note, created_at) VALUES ($1,$2,$3,$4)',
            [orderId, status, STATUS_NOTES[status], daysAgo(days, hours)]
          );
        }
      }
    }
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

async function serializeOrdersBatch(pool, rows) {
  if (rows.length === 0) return [];
  const ids = rows.map((r) => Number(r.id));
  const [itemsRes, eventsRes] = await Promise.all([
    pool.query('SELECT * FROM order_items WHERE order_id = ANY($1::bigint[]) ORDER BY id ASC', [ids]),
    pool.query(
      'SELECT * FROM order_events WHERE order_id = ANY($1::bigint[]) ORDER BY created_at ASC, id ASC',
      [ids]
    ),
  ]);
  const itemsByOrder = new Map();
  for (const item of itemsRes.rows) {
    const k = Number(item.order_id);
    if (!itemsByOrder.has(k)) itemsByOrder.set(k, []);
    itemsByOrder.get(k).push({
      id: Number(item.id),
      productId: item.product_id ? Number(item.product_id) : null,
      name: item.name,
      imageUrl: item.image_url,
      unitPrice: Number(item.unit_price),
      quantity: Number(item.quantity),
      lineTotal: Number(item.line_total),
    });
  }
  const eventsByOrder = new Map();
  for (const ev of eventsRes.rows) {
    const k = Number(ev.order_id);
    if (!eventsByOrder.has(k)) eventsByOrder.set(k, []);
    eventsByOrder.get(k).push({
      id: Number(ev.id),
      status: ev.status,
      note: ev.note,
      createdAt: iso(ev.created_at),
    });
  }
  return rows.map((row) => {
    const id = Number(row.id);
    return {
      id,
      code: orderCode(id),
      trackingNumber: trackingNumber(id),
      customer: { name: row.customer_name, email: row.customer_email },
      address: {
        line1: row.address_line1,
        line2: row.address_line2,
        city: row.city,
        state: row.state,
        postalCode: row.postal_code,
        country: row.country,
        phone: row.phone,
      },
      paymentMethod: row.payment_method,
      paymentStatus: row.payment_status,
      subtotal: Number(row.subtotal),
      shipping: Number(row.shipping),
      total: Number(row.total),
      status: row.status,
      items: itemsByOrder.get(id) ?? [],
      events: eventsByOrder.get(id) ?? [],
      createdAt: iso(row.created_at),
      updatedAt: iso(row.updated_at),
    };
  });
}

function startOfUtcDay(now) {
  return Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
}
function emptyBucket(key, label, fullLabel) {
  return { key, label, fullLabel, revenueCents: 0, profitCents: 0, orders: 0, unitsSold: 0 };
}
function buildDailyBuckets(baseMs, count, { weekdayOnly = false } = {}) {
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(baseMs - (count - 1 - i) * DAY_MS);
    return emptyBucket(
      d.toISOString().slice(0, 10),
      d.toLocaleDateString('en-US', weekdayOnly ? { weekday: 'short', timeZone: 'UTC' } : { month: 'short', day: 'numeric', timeZone: 'UTC' }),
      d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })
    );
  });
}
function buildMonthlyBuckets(year, month, count) {
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(Date.UTC(year, month - (count - 1 - i), 1));
    return emptyBucket(
      d.toISOString().slice(0, 7),
      d.toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' }),
      d.toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' })
    );
  });
}
const totalsFor = (buckets) => {
  const s = buckets.reduce(
    (a, b) => ({
      revenueCents: a.revenueCents + b.revenueCents,
      profitCents: a.profitCents + b.profitCents,
      orders: a.orders + b.orders,
      unitsSold: a.unitsSold + b.unitsSold,
    }),
    { revenueCents: 0, profitCents: 0, orders: 0, unitsSold: 0 }
  );
  return {
    revenue: toMoney(s.revenueCents),
    profit: toMoney(s.profitCents),
    orders: s.orders,
    unitsSold: s.unitsSold,
    averageOrderValue: s.orders > 0 ? toMoney(Math.round(s.revenueCents / s.orders)) : 0,
  };
};
const serializePoints = (buckets) =>
  buckets.map((b) => ({
    key: b.key,
    label: b.label,
    fullLabel: b.fullLabel,
    revenue: toMoney(b.revenueCents),
    profit: toMoney(b.profitCents),
    orders: b.orders,
    unitsSold: b.unitsSold,
  }));

export function createPgApp(pool, { supabase = null } = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '6mb' }));

  // Public, read-only demo dashboard. Registered before the database bootstrap
  // middleware so synthetic demo traffic never touches Postgres (and still
  // works during a database outage or with no auth configured).
  app.get('/api/demo/dashboard', (req, res) => {
    res.json(getDemoDashboard());
  });

  let readyPromise = null;
  const ensureReady = () => {
    if (!readyPromise) {
      readyPromise = (async () => {
        await applySupabaseSchema(pool);
        await seedPgDatabase(pool);
      })().catch((err) => {
        readyPromise = null;
        throw err;
      });
    }
    return readyPromise;
  };

  app.use('/api', async (req, res, next) => {
    // Health reports database connectivity itself (503 with diagnostics).
    if (req.path === '/health') return next();
    try {
      await ensureReady();
      return next();
    } catch (err) {
      return next(err);
    }
  });

  const requireAuth = createAuthMiddleware(supabase);
  const requireUser = createAuthMiddleware(supabase, { failClosed: true });
  const requireAdmin = createAuthMiddleware(supabase, { requireAdmin: true });

  app.get('/api/health', async (req, res) => {
    try {
      await pool.query('SELECT 1');
      res.json({ status: 'ok', auth: supabase ? 'supabase' : 'demo', database: 'postgres' });
    } catch (error) {
      let hint;
      try {
        const host = new URL(pool.options?.connectionString || '').hostname;
        if (/\.supabase\.co$/i.test(host)) {
          hint =
            'This looks like a direct Supabase database host (IPv6-only). Vercel cannot reach it; use the Supabase Session pooler or Transaction pooler connection string as DATABASE_URL.';
        }
      } catch {
        // No usable connection string to inspect.
      }
      console.error('[api-pg] health check failed:', error?.code || '', error?.message || error);
      res.status(503).json({
        status: 'error',
        auth: supabase ? 'supabase' : 'demo',
        database: 'error',
        code: error?.code || null,
        message: error?.message || 'Database connection failed',
        ...(hint ? { hint } : {}),
      });
    }
  });

  // Runtime browser config (public). Lets the SPA use Supabase Auth even when
  // the VITE_* build-time variables were not set on the hosting provider.
  app.get('/api/config', (req, res) => {
    res.json(getPublicSupabaseConfig());
  });

  // Products
  app.get('/api/products', async (req, res) => {
    const { rows } = await pool.query('SELECT * FROM products ORDER BY id ASC');
    res.json({ products: rows.map(serializeProduct) });
  });
  app.get('/api/products/:id', async (req, res) => {
    const id = parseId(req.params.id, 'product');
    const { rows } = await pool.query('SELECT * FROM products WHERE id = $1', [id]);
    if (!rows[0]) throw new ApiError(404, 'Product not found');
    res.json({ product: serializeProduct(rows[0]) });
  });
  app.post('/api/products', requireAdmin, async (req, res) => {
    const result = validateProduct(req.body);
    if (!result.ok) throw new ApiError(400, result.error);
    const { name, description, category, imageUrl, costPrice, salePrice, quantity } = result.value;
    const now = new Date().toISOString();
    const { rows } = await pool.query(
      `INSERT INTO products (name, description, category, image_url, cost_price, sale_price, quantity, created_at, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
      [name, description, category, imageUrl, costPrice, salePrice, quantity, now, now]
    );
    res.status(201).json({ product: serializeProduct(rows[0]) });
  });
  app.put('/api/products/:id', requireAdmin, async (req, res) => {
    const id = parseId(req.params.id, 'product');
    const result = validateProduct(req.body);
    if (!result.ok) throw new ApiError(400, result.error);
    const { name, description, category, imageUrl, costPrice, salePrice, quantity } = result.value;
    const now = new Date().toISOString();
    const { rows } = await pool.query(
      `UPDATE products SET name=$1, description=$2, category=$3, image_url=$4, cost_price=$5, sale_price=$6, quantity=$7, updated_at=$8
       WHERE id=$9 RETURNING *`,
      [name, description, category, imageUrl, costPrice, salePrice, quantity, now, id]
    );
    if (!rows[0]) throw new ApiError(404, 'Product not found');
    res.json({ product: serializeProduct(rows[0]) });
  });
  app.delete('/api/products/:id', requireAdmin, async (req, res) => {
    const id = parseId(req.params.id, 'product');
    const { rowCount } = await pool.query('DELETE FROM products WHERE id = $1', [id]);
    if (rowCount === 0) throw new ApiError(404, 'Product not found');
    res.status(204).end();
  });

  // Orders
  app.get('/api/orders', requireUser, async (req, res) => {
    const trimmed = typeof req.query.email === 'string' ? req.query.email.trim() : '';
    if (!isAdminUser(req.user)) {
      if (!trimmed) {
        throw new ApiError(403, 'Admin access required to view all orders.');
      }
      const userEmail = String(req.user?.email || '').trim().toLowerCase();
      if (trimmed.toLowerCase() !== userEmail) {
        throw new ApiError(403, 'Admin access required to view other customers’ orders.');
      }
    }
    const { rows } = trimmed
      ? await pool.query(
          'SELECT * FROM orders WHERE lower(customer_email) = lower($1) ORDER BY created_at DESC, id DESC',
          [trimmed]
        )
      : await pool.query('SELECT * FROM orders ORDER BY created_at DESC, id DESC');
    res.json({ orders: await serializeOrdersBatch(pool, rows) });
  });
  app.get('/api/orders/:id', requireUser, async (req, res) => {
    const id = parseId(req.params.id, 'order');
    const { rows } = await pool.query('SELECT * FROM orders WHERE id = $1', [id]);
    if (!rows[0]) throw new ApiError(404, 'Order not found');
    if (!isAdminUser(req.user)) {
      const userEmail = String(req.user?.email || '').trim().toLowerCase();
      const orderEmail = String(rows[0].customer_email || '').trim().toLowerCase();
      if (!userEmail || userEmail !== orderEmail) {
        throw new ApiError(403, 'You do not have access to this order.');
      }
    }
    const [order] = await serializeOrdersBatch(pool, rows);
    res.json({ order });
  });
  app.post('/api/orders', requireAuth, async (req, res) => {
    const data = validateOrderPayload(req.body);
    const now = new Date().toISOString();
    const client = await pool.connect();
    let orderId;
    try {
      await client.query('BEGIN');
      const lines = [];
      for (const { productId, quantity } of data.items) {
        const prodRes = await client.query('SELECT * FROM products WHERE id = $1 FOR UPDATE', [productId]);
        const product = prodRes.rows[0];
        if (!product) throw new ApiError(404, `Product ${productId} is no longer available`);
        if (Number(product.quantity) < quantity) {
          throw new ApiError(409, `Only ${product.quantity} left in stock for ${product.name}`);
        }
        const unitCents = toCents(product.sale_price);
        const costCents = toCents(product.cost_price);
        lines.push({ product, quantity, unitCents, costCents, lineCents: unitCents * quantity });
      }
      const subtotalCents = lines.reduce((sum, l) => sum + l.lineCents, 0);
      const settings = await getPgSettings(client);
      const shippingCents =
        subtotalCents >= toCents(settings.freeShippingThreshold) ? 0 : toCents(settings.shippingFee);
      const paymentStatus = data.paymentMethod === 'cod' ? 'pending' : 'paid';
      const ordRes = await client.query(
        `INSERT INTO orders (
          customer_name, customer_email, phone, address_line1, address_line2, city, state,
          postal_code, country, payment_method, payment_status, subtotal, shipping, total,
          status, created_at, updated_at
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,'placed',$15,$16) RETURNING id`,
        [
          data.customer.name, data.customer.email, data.address.phone,
          data.address.line1, data.address.line2, data.address.city, data.address.state,
          data.address.postalCode, data.address.country, data.paymentMethod, paymentStatus,
          toMoney(subtotalCents), toMoney(shippingCents), toMoney(subtotalCents + shippingCents),
          now, now,
        ]
      );
      orderId = Number(ordRes.rows[0].id);
      for (const l of lines) {
        await client.query('UPDATE products SET quantity = quantity - $1, updated_at = $2 WHERE id = $3', [
          l.quantity, now, l.product.id,
        ]);
        await client.query(
          `INSERT INTO order_items (order_id, product_id, name, image_url, unit_price, cost_price, quantity, line_total)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
          [orderId, l.product.id, l.product.name, l.product.image_url, toMoney(l.unitCents), toMoney(l.costCents), l.quantity, toMoney(l.lineCents)]
        );
      }
      await client.query('INSERT INTO order_events (order_id, status, note, created_at) VALUES ($1,$2,$3,$4)', [
        orderId, 'placed', STATUS_NOTES.placed, now,
      ]);
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
    const { rows } = await pool.query('SELECT * FROM orders WHERE id = $1', [orderId]);
    const [order] = await serializeOrdersBatch(pool, rows);
    res.status(201).json({ order });
  });
  app.patch('/api/orders/:id/status', requireAdmin, async (req, res) => {
    const id = parseId(req.params.id, 'order');
    const rawStatus = req.body && typeof req.body === 'object' ? req.body.status : undefined;
    if (typeof rawStatus !== 'string' || !ORDER_STATUSES.includes(rawStatus)) {
      throw new ApiError(400, `Invalid status. Use one of: ${ORDER_STATUSES.join(', ')}`);
    }
    const { rows: existingRows } = await pool.query('SELECT * FROM orders WHERE id = $1', [id]);
    const row = existingRows[0];
    if (!row) throw new ApiError(404, 'Order not found');
    const allowed = STATUS_TRANSITIONS[row.status] ?? [];
    if (!allowed.includes(rawStatus)) {
      throw new ApiError(409, `Cannot change order status from ${row.status} to ${rawStatus}`);
    }
    const now = new Date().toISOString();
    const paymentStatus =
      rawStatus === 'cancelled' && row.payment_status === 'paid' ? 'refunded' : row.payment_status;
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query('UPDATE orders SET status=$1, payment_status=$2, updated_at=$3 WHERE id=$4', [
        rawStatus, paymentStatus, now, id,
      ]);
      await client.query('INSERT INTO order_events (order_id, status, note, created_at) VALUES ($1,$2,$3,$4)', [
        id, rawStatus, STATUS_NOTES[rawStatus], now,
      ]);
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
    const { rows } = await pool.query('SELECT * FROM orders WHERE id = $1', [id]);
    const [order] = await serializeOrdersBatch(pool, rows);
    res.json({ order });
  });

  // Customers
  app.get('/api/customers', requireAdmin, async (req, res) => {
    const { rows } = await pool.query(
      'SELECT customer_email, customer_name, city, country, status, total, created_at FROM orders ORDER BY created_at ASC, id ASC'
    );
    const map = new Map();
    for (const row of rows) {
      const email = String(row.customer_email).trim();
      const key = email.toLowerCase();
      const created = iso(row.created_at);
      const entry = map.get(key) ?? {
        name: row.customer_name, email, city: row.city, country: row.country,
        totalOrders: 0, cancelledOrders: 0, totalSpentCents: 0,
        firstOrderAt: created, lastOrderAt: created,
      };
      entry.name = row.customer_name;
      entry.city = row.city;
      entry.country = row.country;
      entry.totalOrders += 1;
      entry.lastOrderAt = created;
      if (row.status === 'cancelled') entry.cancelledOrders += 1;
      else entry.totalSpentCents += toCents(row.total);
      map.set(key, entry);
    }
    const customers = [...map.values()]
      .map((e) => ({
        name: e.name, email: e.email, city: e.city, country: e.country,
        totalOrders: e.totalOrders, cancelledOrders: e.cancelledOrders,
        totalSpent: toMoney(e.totalSpentCents),
        firstOrderAt: e.firstOrderAt, lastOrderAt: e.lastOrderAt,
      }))
      .sort((a, b) => b.totalSpent - a.totalSpent || b.totalOrders - a.totalOrders || a.name.localeCompare(b.name));
    const lifetimeRevenueCents = customers.reduce((sum, c) => sum + toCents(c.totalSpent), 0);
    res.json({
      customers,
      stats: {
        totalCustomers: customers.length,
        repeatCustomers: customers.filter((c) => c.totalOrders > 1).length,
        activeCustomers: customers.filter((c) => c.totalOrders > c.cancelledOrders).length,
        lifetimeRevenue: toMoney(lifetimeRevenueCents),
        averageLifetimeValue:
          customers.length > 0 ? toMoney(Math.round(lifetimeRevenueCents / customers.length)) : 0,
      },
    });
  });

  // Dashboard
  app.get('/api/dashboard', requireAdmin, async (req, res) => {
    const now = new Date();
    const [ordersRes, linesRes, prodCountRes, settings, statusRowsRes, recentRowsRes] =
      await Promise.all([
        pool.query("SELECT * FROM orders WHERE status <> 'cancelled'"),
        pool.query(
          `SELECT oi.order_id, oi.product_id, oi.name, oi.image_url, oi.unit_price,
                  oi.cost_price, oi.quantity, oi.line_total
             FROM order_items oi
             JOIN orders o ON o.id = oi.order_id
            WHERE o.status <> 'cancelled'`
        ),
        pool.query('SELECT COUNT(*)::int AS count FROM products'),
        getPgSettings(pool),
        pool.query('SELECT status, COUNT(*)::int AS count FROM orders GROUP BY status'),
        pool.query('SELECT * FROM orders ORDER BY created_at DESC, id DESC LIMIT 5'),
      ]);

    const { lowStockThreshold } = settings;
    const [lowStockCountRes, lowStockRowsRes, recentOrders] = await Promise.all([
      pool.query('SELECT COUNT(*)::int AS count FROM products WHERE quantity <= $1', [lowStockThreshold]),
      pool.query('SELECT * FROM products WHERE quantity <= $1 ORDER BY quantity ASC, id ASC LIMIT 5', [
        lowStockThreshold,
      ]),
      serializeOrdersBatch(pool, recentRowsRes.rows),
    ]);

    let revenueCents = 0;
    let profitCents = 0;
    let unitsSold = 0;
    const orderProfitCents = new Map();
    const orderUnits = new Map();
    const productMap = new Map();

    for (const line of linesRes.rows) {
      const units = Number(line.quantity);
      const oid = Number(line.order_id);
      const pid = line.product_id ? Number(line.product_id) : null;
      const lineRev = toCents(line.line_total);
      const lineProf = (toCents(line.unit_price) - toCents(line.cost_price)) * units;
      unitsSold += units;
      profitCents += lineProf;
      orderProfitCents.set(oid, (orderProfitCents.get(oid) ?? 0) + lineProf);
      orderUnits.set(oid, (orderUnits.get(oid) ?? 0) + units);
      const key = pid ?? `name:${line.name}`;
      const entry = productMap.get(key) ?? {
        productId: pid, name: line.name, imageUrl: line.image_url, unitsSold: 0, revenueCents: 0,
      };
      entry.name = line.name;
      if (line.image_url) entry.imageUrl = line.image_url;
      entry.unitsSold += units;
      entry.revenueCents += lineRev;
      productMap.set(key, entry);
    }

    const todayMs = startOfUtcDay(now);
    const year = now.getUTCFullYear();
    const month = now.getUTCMonth();
    const seriesConfigs = [
      { id: '7d', label: 'Last 7 days', period: 'day', current: buildDailyBuckets(todayMs, 7, { weekdayOnly: true }), previous: buildDailyBuckets(todayMs - 7 * DAY_MS, 7, { weekdayOnly: true }) },
      { id: '30d', label: 'Last 30 days', period: 'day', current: buildDailyBuckets(todayMs, 30), previous: buildDailyBuckets(todayMs - 30 * DAY_MS, 30) },
      { id: '1y', label: 'Last 12 months', period: 'month', current: buildMonthlyBuckets(year, month, 12), previous: buildMonthlyBuckets(year, month - 12, 12) },
    ].map((c) => ({
      ...c,
      currentMap: new Map(c.current.map((b) => [b.key, b])),
      previousMap: new Map(c.previous.map((b) => [b.key, b])),
    }));

    let pendingOrders = 0;
    for (const order of ordersRes.rows) {
      const oid = Number(order.id);
      const orderRev = toCents(order.total);
      revenueCents += orderRev;
      if (PENDING_STATUSES.includes(order.status)) pendingOrders += 1;
      const created = iso(order.created_at);
      const dayKey = created.slice(0, 10);
      const monthKey = created.slice(0, 7);
      const orderProf = orderProfitCents.get(oid) ?? 0;
      const units = orderUnits.get(oid) ?? 0;
      for (const c of seriesConfigs) {
        const key = c.period === 'day' ? dayKey : monthKey;
        const cb = c.currentMap.get(key);
        if (cb) { cb.revenueCents += orderRev; cb.profitCents += orderProf; cb.orders += 1; cb.unitsSold += units; }
        const pb = c.previousMap.get(key);
        if (pb) { pb.revenueCents += orderRev; pb.profitCents += orderProf; pb.orders += 1; pb.unitsSold += units; }
      }
    }

    const sales = Object.fromEntries(
      seriesConfigs.map((c) => [
        c.id,
        { range: c.id, label: c.label, points: serializePoints(c.current), totals: totalsFor(c.current), previousTotals: totalsFor(c.previous) },
      ])
    );
    const orderStatusCounts = Object.fromEntries(ORDER_STATUSES.map((s) => [s, 0]));
    for (const row of statusRowsRes.rows) {
      if (row.status in orderStatusCounts) orderStatusCounts[row.status] = Number(row.count);
    }
    const totalOrders = ordersRes.rows.length;

    res.json({
      stats: {
        totalRevenue: toMoney(revenueCents),
        totalProfit: toMoney(profitCents),
        totalOrders,
        pendingOrders,
        totalProducts: prodCountRes.rows[0].count,
        lowStockCount: lowStockCountRes.rows[0].count,
        unitsSold,
        averageOrderValue: totalOrders > 0 ? toMoney(Math.round(revenueCents / totalOrders)) : 0,
      },
      salesByDay: sales['7d'].points.map((p) => ({
        date: p.key, label: p.label, revenue: p.revenue, profit: p.profit, orders: p.orders,
      })),
      sales,
      thresholds: { lowStockThreshold },
      orderStatusCounts,
      lowStock: lowStockRowsRes.rows.map(serializeProduct),
      recentOrders,
      topProducts: [...productMap.values()]
        .sort((a, b) => b.unitsSold - a.unitsSold || b.revenueCents - a.revenueCents || a.name.localeCompare(b.name))
        .slice(0, 5)
        .map((e) => ({
          productId: e.productId, name: e.name, imageUrl: e.imageUrl,
          unitsSold: e.unitsSold, revenue: toMoney(e.revenueCents),
        })),
    });
  });

  // Settings
  app.get('/api/settings', async (req, res) => {
    res.json({ settings: await getPgSettings(pool), defaults: DEFAULT_SETTINGS });
  });
  app.put('/api/settings', requireAdmin, async (req, res) => {
    const current = await getPgSettings(pool);
    const next = validateSettingsPatch(req.body, current);
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      for (const key of SETTING_KEYS) {
        await client.query(
          `INSERT INTO settings (key, value) VALUES ($1, $2)
           ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
          [key, JSON.stringify(next[key])]
        );
      }
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
    res.json({ settings: next, defaults: DEFAULT_SETTINGS });
  });
  app.post('/api/settings/reset', requireAdmin, async (req, res) => {
    if (req.body?.confirm !== 'DELETE') {
      throw new ApiError(400, 'Type DELETE to confirm resetting all store data.');
    }
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query('TRUNCATE TABLE order_events, order_items, orders, products RESTART IDENTITY CASCADE');
      await client.query('DELETE FROM settings');
      await client.query("INSERT INTO settings (key, value) VALUES ('skip_seed', 'true')");
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
    res.json({ ok: true, settings: { ...DEFAULT_SETTINGS }, defaults: DEFAULT_SETTINGS });
  });

  app.use('/api', (req, res) => {
    res.status(404).json({ error: 'Not found' });
  });

  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (res.headersSent) return next(err);
    if (err instanceof ApiError) return res.status(err.status).json({ error: err.message });
    if (err.type === 'entity.too.large') {
      return res.status(413).json({ error: 'Request is too large. Try a smaller image.' });
    }
    if (err instanceof SyntaxError && 'body' in err) {
      return res.status(400).json({ error: 'Invalid JSON body' });
    }
    console.error('[api-pg]', err);
    return res.status(500).json({ error: 'Something went wrong on the server' });
  });

  return app;
}
