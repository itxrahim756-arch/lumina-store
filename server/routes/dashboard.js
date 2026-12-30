import { Router } from 'express';
import { LOW_STOCK_THRESHOLD } from '../constants.js';
import { listOrders } from '../orders-service.js';
import { serializeProduct } from './products.js';

const toCents = (amount) => Math.round((Number(amount) + Number.EPSILON) * 100);
const toMoney = (cents) => Math.round(cents) / 100;

const PENDING_STATUSES = ['placed', 'processing', 'shipped', 'out_for_delivery'];

function buildLastSevenDays(now) {
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(todayUtc - (6 - index) * 86400000);
    return {
      date: date.toISOString().slice(0, 10),
      label: date.toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' }),
    };
  });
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

  let pendingOrders = 0;
  const days = buildLastSevenDays(now);
  const byDay = new Map(
    days.map((day) => [day.date, { ...day, revenueCents: 0, profitCents: 0, orders: 0 }])
  );

  for (const order of orders) {
    revenueCents += toCents(order.total);
    if (PENDING_STATUSES.includes(order.status)) pendingOrders += 1;

    const bucket = byDay.get(String(order.created_at).slice(0, 10));
    if (bucket) {
      bucket.revenueCents += toCents(order.total);
      bucket.profitCents += orderProfitCents.get(order.id) ?? 0;
      bucket.orders += 1;
    }
  }

  const totalOrders = orders.length;
  const totalProductCount = db.prepare('SELECT COUNT(*) AS count FROM products').get().count;
  const lowStockCount = db
    .prepare('SELECT COUNT(*) AS count FROM products WHERE quantity <= ?')
    .get(LOW_STOCK_THRESHOLD).count;
  const lowStock = db
    .prepare('SELECT * FROM products WHERE quantity <= ? ORDER BY quantity ASC, id ASC LIMIT 5')
    .all(LOW_STOCK_THRESHOLD)
    .map(serializeProduct);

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
    salesByDay: days.map((day) => {
      const bucket = byDay.get(day.date);
      return {
        date: day.date,
        label: day.label,
        revenue: toMoney(bucket.revenueCents),
        profit: toMoney(bucket.profitCents),
        orders: bucket.orders,
      };
    }),
    lowStock,
    recentOrders: listOrders(db).slice(0, 5),
    topProducts,
  };
}

export function createDashboardRouter(db) {
  const router = Router();

  router.get('/', (req, res) => {
    res.json(getDashboard(db));
  });

  return router;
}
