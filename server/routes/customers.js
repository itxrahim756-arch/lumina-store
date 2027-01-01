import { Router } from 'express';

const toCents = (amount) => Math.round((Number(amount) + Number.EPSILON) * 100);
const toMoney = (cents) => Math.round(cents) / 100;

/**
 * Customer directory derived from the orders table (there are no accounts in
 * this demo). Cancelled orders count towards order history but not spend.
 */
export function listCustomers(db) {
  const rows = db
    .prepare(
      `SELECT customer_email, customer_name, city, country, status, total, created_at
         FROM orders
        ORDER BY created_at ASC, id ASC`
    )
    .all();

  const map = new Map();
  for (const row of rows) {
    const email = String(row.customer_email).trim();
    const key = email.toLowerCase();
    const entry = map.get(key) ?? {
      name: row.customer_name,
      email,
      city: row.city,
      country: row.country,
      totalOrders: 0,
      cancelledOrders: 0,
      totalSpentCents: 0,
      firstOrderAt: row.created_at,
      lastOrderAt: row.created_at,
    };
    entry.name = row.customer_name;
    entry.city = row.city;
    entry.country = row.country;
    entry.totalOrders += 1;
    entry.lastOrderAt = row.created_at;
    if (row.status === 'cancelled') {
      entry.cancelledOrders += 1;
    } else {
      entry.totalSpentCents += toCents(row.total);
    }
    map.set(key, entry);
  }

  const customers = [...map.values()]
    .map((entry) => ({
      name: entry.name,
      email: entry.email,
      city: entry.city,
      country: entry.country,
      totalOrders: entry.totalOrders,
      cancelledOrders: entry.cancelledOrders,
      totalSpent: toMoney(entry.totalSpentCents),
      firstOrderAt: entry.firstOrderAt,
      lastOrderAt: entry.lastOrderAt,
    }))
    .sort(
      (a, b) =>
        b.totalSpent - a.totalSpent ||
        b.totalOrders - a.totalOrders ||
        a.name.localeCompare(b.name)
    );

  const lifetimeRevenueCents = customers.reduce(
    (sum, customer) => sum + toCents(customer.totalSpent),
    0
  );
  const repeatCustomers = customers.filter((customer) => customer.totalOrders > 1).length;

  return {
    customers,
    stats: {
      totalCustomers: customers.length,
      repeatCustomers,
      activeCustomers: customers.filter((customer) => customer.totalOrders > customer.cancelledOrders)
        .length,
      lifetimeRevenue: toMoney(lifetimeRevenueCents),
      averageLifetimeValue:
        customers.length > 0 ? toMoney(Math.round(lifetimeRevenueCents / customers.length)) : 0,
    },
  };
}

const noop = (req, res, next) => next();

export function createCustomersRouter(db, { requireAdmin = noop } = {}) {
  const router = Router();

  router.get('/', requireAdmin, (req, res) => {
    res.json(listCustomers(db));
  });

  return router;
}
