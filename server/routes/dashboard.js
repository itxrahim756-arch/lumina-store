import { Router } from 'express';
import { ORDER_STATUSES } from '../constants.js';
import { listOrders } from '../orders-service.js';
import { getSettings } from '../settings.js';
import { serializeProduct } from './products.js';

const toCents = (amount) => Math.round((Number(amount) + Number.EPSILON) * 100);
const toMoney = (cents) => Math.round(cents) / 100;
const DAY_MS = 86400000;

const PENDING_STATUSES = ['placed', 'processing', 'shipped', 'out_for_delivery'];

function startOfUtcDay(now) {
  return Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
}

function emptyBucket(key, label, fullLabel) {
  return {
    key,
    label,
    fullLabel,
    revenueCents: 0,
    profitCents: 0,
    orders: 0,
    unitsSold: 0,
  };
}

function buildDailyBuckets(baseMs, count, { weekdayOnly = false } = {}) {
  return Array.from({ length: count }, (_, index) => {
    const date = new Date(baseMs - (count - 1 - index) * DAY_MS);
    const key = date.toISOString().slice(0, 10);
    return emptyBucket(
      key,
      date.toLocaleDateString(
        'en-US',
        weekdayOnly
          ? { weekday: 'short', timeZone: 'UTC' }
          : { month: 'short', day: 'numeric', timeZone: 'UTC' }
      ),
      date.toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        timeZone: 'UTC',
      })
    );
  });
}

function buildMonthlyBuckets(year, month, count) {
  return Array.from({ length: count }, (_, index) => {
    const date = new Date(Date.UTC(year, month - (count - 1 - index), 1));
    return emptyBucket(
      date.toISOString().slice(0, 7),
      date.toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' }),
      date.toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' })
    );
  });
}

function bucketIndex(buckets) {
  return new Map(buckets.map((bucket) => [bucket.key, bucket]));
}

function addToBucket(bucket, order, revenueCents, profitCents, units) {
  if (!bucket) return;
  bucket.revenueCents += revenueCents;
  bucket.profitCents += profitCents;
  bucket.orders += 1;
  bucket.unitsSold += units;
}

function totalsFor(buckets) {
  const sum = buckets.reduce(
    (acc, bucket) => ({
      revenueCents: acc.revenueCents + bucket.revenueCents,
      profitCents: acc.profitCents + bucket.profitCents,
      orders: acc.orders + bucket.orders,
      unitsSold: acc.unitsSold + bucket.unitsSold,
    }),
    { revenueCents: 0, profitCents: 0, orders: 0, unitsSold: 0 }
  );
  return {
    revenue: toMoney(sum.revenueCents),
    profit: toMoney(sum.profitCents),
    orders: sum.orders,
    unitsSold: sum.unitsSold,
    averageOrderValue: sum.orders > 0 ? toMoney(Math.round(sum.revenueCents / sum.orders)) : 0,
  };
}

function serializePoints(buckets) {
  return buckets.map((bucket) => ({
    key: bucket.key,
    label: bucket.label,
    fullLabel: bucket.fullLabel,
    revenue: toMoney(bucket.revenueCents),
    profit: toMoney(bucket.profitCents),
    orders: bucket.orders,
    unitsSold: bucket.unitsSold,
  }));
}

export function getDashboard(db, now = new Date()) {
  const orders = db.prepare("SELECT * FROM orders WHERE status <> 'cancelled'").all();
  const lines = db
    .prepare(
      `SELECT oi.order_id, oi.product_id, oi.name, oi.image_url, oi.unit_price,
              oi.cost_price, oi.quantity, oi.line_total
         FROM order_items oi
         JOIN orders o ON o.id = oi.order_id
        WHERE o.status <> 'cancelled'`
    )
    .all();

  let revenueCents = 0;
  let profitCents = 0;
  let unitsSold = 0;
  const orderProfitCents = new Map();
  const orderUnits = new Map();
  const productMap = new Map();

  for (const line of lines) {
    const units = Number(line.quantity);
    const lineRevenue = toCents(line.line_total);
    const lineProfit = (toCents(line.unit_price) - toCents(line.cost_price)) * units;

    unitsSold += units;
    profitCents += lineProfit;
    orderProfitCents.set(
      line.order_id,
      (orderProfitCents.get(line.order_id) ?? 0) + lineProfit
    );
    orderUnits.set(line.order_id, (orderUnits.get(line.order_id) ?? 0) + units);

    const key = line.product_id ?? `name:${line.name}`;
    const entry = productMap.get(key) ?? {
      productId: line.product_id,
      name: line.name,
      imageUrl: line.image_url,
      unitsSold: 0,
      revenueCents: 0,
    };
    entry.name = line.name;
    if (line.image_url) entry.imageUrl = line.image_url;
    entry.unitsSold += units;
    entry.revenueCents += lineRevenue;
    productMap.set(key, entry);
  }

  // Build the three sales windows (7 days, 30 days, 12 months) plus the
  // immediately preceding window of the same length for period comparisons.
  const todayMs = startOfUtcDay(now);
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth();

  const seriesConfigs = [
    {
      id: '7d',
      label: 'Last 7 days',
      period: 'day',
      current: buildDailyBuckets(todayMs, 7, { weekdayOnly: true }),
      previous: buildDailyBuckets(todayMs - 7 * DAY_MS, 7, { weekdayOnly: true }),
    },
    {
      id: '30d',
      label: 'Last 30 days',
      period: 'day',
      current: buildDailyBuckets(todayMs, 30),
      previous: buildDailyBuckets(todayMs - 30 * DAY_MS, 30),
    },
    {
      id: '1y',
      label: 'Last 12 months',
      period: 'month',
      current: buildMonthlyBuckets(year, month, 12),
      previous: buildMonthlyBuckets(year, month - 12, 12),
    },
  ].map((config) => ({
    ...config,
    currentMap: bucketIndex(config.current),
    previousMap: bucketIndex(config.previous),
  }));

  let pendingOrders = 0;
  for (const order of orders) {
    revenueCents += toCents(order.total);
    if (PENDING_STATUSES.includes(order.status)) pendingOrders += 1;

    const createdAt = String(order.created_at);
    const dayKey = createdAt.slice(0, 10);
    const monthKey = createdAt.slice(0, 7);
    const orderRevenue = toCents(order.total);
    const orderProfit = orderProfitCents.get(order.id) ?? 0;
    const units = orderUnits.get(order.id) ?? 0;

    for (const config of seriesConfigs) {
      const key = config.period === 'day' ? dayKey : monthKey;
      addToBucket(config.currentMap.get(key), order, orderRevenue, orderProfit, units);
      addToBucket(config.previousMap.get(key), order, orderRevenue, orderProfit, units);
    }
  }

  const sales = Object.fromEntries(
    seriesConfigs.map((config) => [
      config.id,
      {
        range: config.id,
        label: config.label,
        points: serializePoints(config.current),
        totals: totalsFor(config.current),
        previousTotals: totalsFor(config.previous),
      },
    ])
  );

  const salesByDay = sales['7d'].points.map((point) => ({
    date: point.key,
    label: point.label,
    revenue: point.revenue,
    profit: point.profit,
    orders: point.orders,
  }));

  const totalOrders = orders.length;
  const totalProductCount = db.prepare('SELECT COUNT(*) AS count FROM products').get().count;
  const { lowStockThreshold } = getSettings(db);
  const lowStockCount = db
    .prepare('SELECT COUNT(*) AS count FROM products WHERE quantity <= ?')
    .get(lowStockThreshold).count;
  const lowStock = db
    .prepare('SELECT * FROM products WHERE quantity <= ? ORDER BY quantity ASC, id ASC LIMIT 5')
    .all(lowStockThreshold)
    .map(serializeProduct);

  const orderStatusCounts = Object.fromEntries(ORDER_STATUSES.map((status) => [status, 0]));
  for (const row of db
    .prepare('SELECT status, COUNT(*) AS count FROM orders GROUP BY status')
    .all()) {
    if (row.status in orderStatusCounts) orderStatusCounts[row.status] = row.count;
  }

  const topProducts = [...productMap.values()]
    .sort(
      (a, b) =>
        b.unitsSold - a.unitsSold ||
        b.revenueCents - a.revenueCents ||
        a.name.localeCompare(b.name)
    )
    .slice(0, 5)
    .map((entry) => ({
      productId: entry.productId,
      name: entry.name,
      imageUrl: entry.imageUrl,
      unitsSold: entry.unitsSold,
      revenue: toMoney(entry.revenueCents),
    }));

  return {
    stats: {
      totalRevenue: toMoney(revenueCents),
      totalProfit: toMoney(profitCents),
      totalOrders,
      pendingOrders,
      totalProducts: totalProductCount,
      lowStockCount,
      unitsSold,
      averageOrderValue:
        totalOrders > 0 ? toMoney(Math.round(revenueCents / totalOrders)) : 0,
    },
    salesByDay,
    sales,
    thresholds: { lowStockThreshold },
    orderStatusCounts,
    lowStock,
    recentOrders: listOrders(db).slice(0, 5),
    topProducts,
  };
}

const noop = (req, res, next) => next();

export function createDashboardRouter(db, { requireAdmin = noop } = {}) {
  const router = Router();

  router.get('/', requireAdmin, (req, res) => {
    res.json(getDashboard(db));
  });

  return router;
}
