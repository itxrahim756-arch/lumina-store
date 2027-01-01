import {
  DEFAULT_SETTINGS,
  ORDER_STATUSES,
  STATUS_NOTES,
} from './constants.js';

const DAY_MS = 86400000;
const toCents = (amount) => Math.round((Number(amount) + Number.EPSILON) * 100);
const toMoney = (cents) => Math.round(cents) / 100;

const DEMO_EMAIL_DOMAIN = 'demo.lumina.example';
const PENDING_STATUSES = ['placed', 'processing', 'shipped', 'out_for_delivery'];

const DEMO_PRODUCTS = [
  {
    id: 9001,
    name: 'Aurora Wireless Headphones',
    description:
      'Immersive over-ear headphones with plush memory-foam cushions, warm balanced sound and up to 36 hours of battery life.',
    category: 'Tech',
    imageUrl: '/images/seed/headphones.jpg',
    costPrice: 62,
    salePrice: 129.99,
    quantity: 24,
  },
  {
    id: 9002,
    name: 'Halo Minimal Watch',
    description:
      'A clean, everyday timepiece with a brushed silver case, soft silicone strap and understated dial.',
    category: 'Accessories',
    imageUrl: '/images/seed/watch.jpg',
    costPrice: 48,
    salePrice: 119,
    quantity: 16,
  },
  {
    id: 9003,
    name: 'Prism Runner Sneakers',
    description:
      'Playful color-block trainers with a cushioned sole and breathable upper, built for city strolls and weekend escapes.',
    category: 'Fashion',
    imageUrl: '/images/seed/sneakers.jpg',
    costPrice: 28,
    salePrice: 74.5,
    quantity: 4,
  },
  {
    id: 9004,
    name: 'Morning Ritual Coffee Mug',
    description:
      'A generous stoneware mug with a comfortable handle and satin glaze, made for slow, unhurried mornings.',
    category: 'Home',
    imageUrl: '/images/seed/coffee.jpg',
    costPrice: 9.5,
    salePrice: 24,
    quantity: 32,
  },
  {
    id: 9005,
    name: 'Studio Arc Task Lamp',
    description:
      'A powder-coated metal task lamp with a wide dome shade and an adjustable arm for focused desk light.',
    category: 'Home',
    imageUrl: '/images/seed/lamp.jpg',
    costPrice: 21,
    salePrice: 58,
    quantity: 3,
  },
  {
    id: 9006,
    name: 'Trailhead Everyday Backpack',
    description:
      'A thoughtfully organized daypack with a padded laptop sleeve, water-bottle pocket and durable canvas shell.',
    category: 'Accessories',
    imageUrl: '/images/seed/backpack.jpg',
    costPrice: 36,
    salePrice: 84,
    quantity: 9,
  },
  {
    id: 9007,
    name: 'Solstice Round Sunglasses',
    description:
      'Retro round frames with UV400 lenses and a lightweight, comfortable fit for bright days and long drives.',
    category: 'Fashion',
    imageUrl: '/images/seed/sunglasses.jpg',
    costPrice: 14,
    salePrice: 39.5,
    quantity: 21,
  },
];

const DEMO_CUSTOMERS = [
  {
    name: 'Avery Stone',
    email: `avery.stone@${DEMO_EMAIL_DOMAIN}`,
    phone: '555-0191',
    address: {
      line1: '1 Sample Street',
      line2: '',
      city: 'Portland',
      state: 'OR',
      postalCode: '97205',
      country: 'United States',
    },
  },
  {
    name: 'Jordan Blake',
    email: `jordan.blake@${DEMO_EMAIL_DOMAIN}`,
    phone: '555-0192',
    address: {
      line1: '2 Example Avenue',
      line2: '',
      city: 'Austin',
      state: 'TX',
      postalCode: '78701',
      country: 'United States',
    },
  },
  {
    name: 'Priya Nair',
    email: `priya.nair@${DEMO_EMAIL_DOMAIN}`,
    phone: '555-0193',
    address: {
      line1: '3 Demo Court',
      line2: 'Unit 2',
      city: 'Jersey City',
      state: 'NJ',
      postalCode: '07302',
      country: 'United States',
    },
  },
  {
    name: 'Luca Moretti',
    email: `luca.moretti@${DEMO_EMAIL_DOMAIN}`,
    phone: '555-0194',
    address: {
      line1: '4 Placeholder Road',
      line2: '',
      city: 'Denver',
      state: 'CO',
      postalCode: '80202',
      country: 'United States',
    },
  },
  {
    name: 'Samira Khan',
    email: `samira.khan@${DEMO_EMAIL_DOMAIN}`,
    phone: '555-0195',
    address: {
      line1: '5 Fictional Lane',
      line2: '',
      city: 'Chicago',
      state: 'IL',
      postalCode: '60601',
      country: 'United States',
    },
  },
  {
    name: 'River Chen',
    email: `river.chen@${DEMO_EMAIL_DOMAIN}`,
    phone: '555-0196',
    address: {
      line1: '6 Mockingbird Way',
      line2: '',
      city: 'Seattle',
      state: 'WA',
      postalCode: '98101',
      country: 'United States',
    },
  },
  {
    name: 'Noor Haddad',
    email: `noor.haddad@${DEMO_EMAIL_DOMAIN}`,
    phone: '555-0197',
    address: {
      line1: '7 Specimen Terrace',
      line2: '',
      city: 'Boston',
      state: 'MA',
      postalCode: '02108',
      country: 'United States',
    },
  },
];

// Relative ages keep the demo charts populated at any date. All figures are
// synthetic; nothing here is read from the real database.
const DEMO_ORDER_SPECS = [
  {
    customer: 0,
    status: 'placed',
    paymentMethod: 'card',
    paymentStatus: 'paid',
    ageHours: 2,
    items: [{ product: 0, quantity: 1 }],
  },
  {
    customer: 1,
    status: 'processing',
    paymentMethod: 'cod',
    paymentStatus: 'pending',
    ageHours: 8,
    items: [{ product: 3, quantity: 2 }],
  },
  {
    customer: 2,
    status: 'shipped',
    paymentMethod: 'upi',
    paymentStatus: 'paid',
    ageHours: 28,
    items: [
      { product: 1, quantity: 1 },
      { product: 6, quantity: 1 },
    ],
  },
  {
    customer: 3,
    status: 'out_for_delivery',
    paymentMethod: 'netbanking',
    paymentStatus: 'paid',
    ageHours: 50,
    items: [
      { product: 5, quantity: 1 },
      { product: 2, quantity: 1 },
    ],
  },
  {
    customer: 4,
    status: 'delivered',
    paymentMethod: 'card',
    paymentStatus: 'paid',
    ageHours: 75,
    items: [
      { product: 0, quantity: 2 },
      { product: 4, quantity: 1 },
    ],
  },
  {
    customer: 5,
    status: 'cancelled',
    paymentMethod: 'card',
    paymentStatus: 'refunded',
    ageHours: 100,
    cancelledFrom: 'placed',
    items: [{ product: 2, quantity: 1 }],
  },
  {
    customer: 6,
    status: 'delivered',
    paymentMethod: 'upi',
    paymentStatus: 'paid',
    ageHours: 125,
    items: [{ product: 1, quantity: 2 }],
  },
  {
    customer: 0,
    status: 'delivered',
    paymentMethod: 'card',
    paymentStatus: 'paid',
    ageHours: 9 * 24,
    items: [
      { product: 4, quantity: 1 },
      { product: 3, quantity: 3 },
    ],
  },
  {
    customer: 1,
    status: 'delivered',
    paymentMethod: 'cod',
    paymentStatus: 'paid',
    ageHours: 14 * 24,
    items: [{ product: 5, quantity: 2 }],
  },
  {
    customer: 2,
    status: 'delivered',
    paymentMethod: 'card',
    paymentStatus: 'paid',
    ageHours: 21 * 24,
    items: [{ product: 0, quantity: 1 }],
  },
  {
    customer: 3,
    status: 'cancelled',
    paymentMethod: 'upi',
    paymentStatus: 'refunded',
    ageHours: 27 * 24,
    cancelledFrom: 'processing',
    items: [{ product: 6, quantity: 3 }],
  },
  {
    customer: 4,
    status: 'delivered',
    paymentMethod: 'card',
    paymentStatus: 'paid',
    ageHours: 45 * 24,
    items: [
      { product: 2, quantity: 2 },
      { product: 3, quantity: 1 },
    ],
  },
  {
    customer: 6,
    status: 'delivered',
    paymentMethod: 'netbanking',
    paymentStatus: 'paid',
    ageHours: 90 * 24,
    items: [
      { product: 1, quantity: 1 },
      { product: 5, quantity: 1 },
    ],
  },
  {
    customer: 5,
    status: 'delivered',
    paymentMethod: 'card',
    paymentStatus: 'paid',
    ageHours: 160 * 24,
    items: [
      { product: 0, quantity: 1 },
      { product: 6, quantity: 2 },
    ],
  },
  {
    customer: 0,
    status: 'delivered',
    paymentMethod: 'card',
    paymentStatus: 'paid',
    ageHours: 400 * 24,
    items: [{ product: 4, quantity: 2 }],
  },
];

function buildDemoProducts(now) {
  const timestamp = new Date(now.getTime() - 30 * DAY_MS).toISOString();
  return DEMO_PRODUCTS.map((product) => ({
    ...product,
    createdAt: timestamp,
    updatedAt: timestamp,
  }));
}

function statusChainFor(spec) {
  if (spec.status === 'cancelled') {
    return spec.cancelledFrom === 'processing'
      ? ['placed', 'processing', 'cancelled']
      : ['placed', 'cancelled'];
  }
  const chain = ['placed'];
  if (spec.status === 'placed') return chain;
  chain.push('processing');
  if (spec.status === 'processing') return chain;
  chain.push('shipped');
  if (spec.status === 'shipped') return chain;
  chain.push('out_for_delivery');
  if (spec.status === 'out_for_delivery') return chain;
  chain.push('delivered');
  return chain;
}

function buildEvents(orderId, spec, createdAt) {
  const chain = statusChainFor(spec);
  let elapsedHours = 0;
  return chain.map((status, index) => {
    if (index > 0) {
      if (status === 'cancelled') elapsedHours += 2;
      else if (status === 'processing') elapsedHours += 3;
      else if (status === 'shipped') elapsedHours += 11;
      else if (status === 'out_for_delivery') elapsedHours += 16;
      else elapsedHours += 12;
    }
    return {
      id: orderId * 100 + index,
      status,
      note: STATUS_NOTES[status],
      createdAt: new Date(createdAt.getTime() + elapsedHours * 3600000).toISOString(),
    };
  });
}

function buildDemoOrders(now) {
  const freeShippingCents = toCents(DEFAULT_SETTINGS.freeShippingThreshold);
  const shippingFeeCents = toCents(DEFAULT_SETTINGS.shippingFee);

  return DEMO_ORDER_SPECS.map((spec, index) => {
    const id = 9001 + index;
    const number = String(index + 1).padStart(4, '0');
    const createdAt = new Date(now.getTime() - spec.ageHours * 3600000);
    const customer = DEMO_CUSTOMERS[spec.customer];
    const items = spec.items.map((line, itemIndex) => {
      const product = DEMO_PRODUCTS[line.product];
      const unitCents = toCents(product.salePrice);
      return {
        id: id * 100 + itemIndex,
        productId: product.id,
        name: product.name,
        imageUrl: product.imageUrl,
        unitPrice: toMoney(unitCents),
        quantity: line.quantity,
        lineTotal: toMoney(unitCents * line.quantity),
      };
    });
    const subtotalCents = items.reduce(
      (sum, item) => sum + toCents(item.unitPrice) * item.quantity,
      0
    );
    const shippingCents = subtotalCents >= freeShippingCents ? 0 : shippingFeeCents;
    const events = buildEvents(id, spec, createdAt);
    return {
      id,
      code: `DEMO-${number}`,
      trackingNumber: `DEMO${String(index + 1).padStart(7, '0')}`,
      customer: { name: customer.name, email: customer.email },
      address: { ...customer.address, phone: customer.phone },
      paymentMethod: spec.paymentMethod,
      paymentStatus: spec.paymentStatus,
      subtotal: toMoney(subtotalCents),
      shipping: toMoney(shippingCents),
      total: toMoney(subtotalCents + shippingCents),
      status: spec.status,
      items,
      events,
      createdAt: createdAt.toISOString(),
      updatedAt: events[events.length - 1].createdAt,
    };
  });
}

function buildDemoCustomers(orders) {
  const map = new Map();
  for (const order of orders) {
    const email = order.customer.email;
    const key = email.toLowerCase();
    const createdAt = order.createdAt;
    const entry = map.get(key) ?? {
      name: order.customer.name,
      email,
      city: order.address.city,
      country: order.address.country,
      totalOrders: 0,
      cancelledOrders: 0,
      totalSpentCents: 0,
      firstOrderAt: createdAt,
      lastOrderAt: createdAt,
    };
    entry.name = order.customer.name;
    entry.city = order.address.city;
    entry.country = order.address.country;
    entry.totalOrders += 1;
    if (order.status === 'cancelled') entry.cancelledOrders += 1;
    else entry.totalSpentCents += toCents(order.total);
    if (createdAt < entry.firstOrderAt) entry.firstOrderAt = createdAt;
    if (createdAt > entry.lastOrderAt) entry.lastOrderAt = createdAt;
    map.set(key, entry);
  }

  const customers = [...map.values()]
    .sort(
      (a, b) =>
        b.totalSpentCents - a.totalSpentCents ||
        b.totalOrders - a.totalOrders ||
        a.name.localeCompare(b.name)
    )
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
    }));

  const lifetimeRevenueCents = customers.reduce((sum, c) => sum + toCents(c.totalSpent), 0);
  return {
    customers,
    stats: {
      totalCustomers: customers.length,
      repeatCustomers: customers.filter((c) => c.totalOrders > 1).length,
      activeCustomers: customers.filter((c) => c.totalOrders > c.cancelledOrders).length,
      lifetimeRevenue: toMoney(lifetimeRevenueCents),
      averageLifetimeValue:
        customers.length > 0 ? toMoney(Math.round(lifetimeRevenueCents / customers.length)) : 0,
    },
  };
}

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
    return emptyBucket(
      date.toISOString().slice(0, 10),
      date.toLocaleDateString(
        'en-US',
        weekdayOnly ? { weekday: 'short', timeZone: 'UTC' } : { month: 'short', day: 'numeric', timeZone: 'UTC' }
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

function addToBucket(bucket, revenueCents, profitCents, units) {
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

function buildDemoDashboard({ orders, products, now }) {
  const activeOrders = orders.filter((order) => order.status !== 'cancelled');
  const productById = new Map(products.map((product) => [product.id, product]));
  const productMap = new Map();
  let profitCents = 0;
  let unitsSold = 0;
  const orderUnits = new Map();
  const orderProfitCents = new Map();

  for (const order of activeOrders) {
    let orderProfit = 0;
    let orderUnitCount = 0;
    for (const item of order.items) {
      const product = productById.get(item.productId);
      const unitCostCents = toCents(product?.costPrice ?? 0);
      const lineProfit = (toCents(item.unitPrice) - unitCostCents) * item.quantity;
      orderProfit += lineProfit;
      orderUnitCount += item.quantity;
      unitsSold += item.quantity;
      profitCents += lineProfit;

      const key = item.productId ?? `name:${item.name}`;
      const entry = productMap.get(key) ?? {
        productId: item.productId ?? null,
        name: item.name,
        imageUrl: item.imageUrl,
        unitsSold: 0,
        revenueCents: 0,
      };
      entry.name = item.name;
      if (item.imageUrl) entry.imageUrl = item.imageUrl;
      entry.unitsSold += item.quantity;
      entry.revenueCents += toCents(item.lineTotal);
      productMap.set(key, entry);
    }
    orderProfitCents.set(order.id, orderProfit);
    orderUnits.set(order.id, orderUnitCount);
  }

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

  let revenueCents = 0;
  let pendingOrders = 0;
  for (const order of activeOrders) {
    const orderRevenueCents = toCents(order.total);
    revenueCents += orderRevenueCents;
    if (PENDING_STATUSES.includes(order.status)) pendingOrders += 1;
    const dayKey = order.createdAt.slice(0, 10);
    const monthKey = order.createdAt.slice(0, 7);
    const orderProfit = orderProfitCents.get(order.id) ?? 0;
    const units = orderUnits.get(order.id) ?? 0;
    for (const config of seriesConfigs) {
      const key = config.period === 'day' ? dayKey : monthKey;
      addToBucket(config.currentMap.get(key), orderRevenueCents, orderProfit, units);
      addToBucket(config.previousMap.get(key), orderRevenueCents, orderProfit, units);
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

  const lowStockThreshold = DEFAULT_SETTINGS.lowStockThreshold;
  const lowStock = products
    .filter((product) => product.quantity <= lowStockThreshold)
    .sort((a, b) => a.quantity - b.quantity || a.id - b.id)
    .slice(0, 5);

  const orderStatusCounts = Object.fromEntries(ORDER_STATUSES.map((status) => [status, 0]));
  for (const order of orders) {
    if (order.status in orderStatusCounts) orderStatusCounts[order.status] += 1;
  }

  const recentOrders = [...orders]
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : b.id - a.id))
    .slice(0, 5);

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
      totalOrders: activeOrders.length,
      pendingOrders,
      totalProducts: products.length,
      lowStockCount: products.filter((product) => product.quantity <= lowStockThreshold).length,
      unitsSold,
      averageOrderValue:
        activeOrders.length > 0 ? toMoney(Math.round(revenueCents / activeOrders.length)) : 0,
    },
    salesByDay,
    sales,
    thresholds: { lowStockThreshold },
    orderStatusCounts,
    lowStock,
    recentOrders,
    topProducts,
  };
}

export function getDemoDashboard(now = new Date()) {
  const products = buildDemoProducts(now);
  const orders = buildDemoOrders(now);
  const customers = buildDemoCustomers(orders);
  const dashboard = buildDemoDashboard({ orders, products, now });

  return {
    demo: true,
    notice:
      'Sample demo data for preview only — no real customers, orders or store figures are shown.',
    generatedAt: now.toISOString(),
    dashboard,
    products,
    orders,
    customers,
    settings: DEFAULT_SETTINGS,
  };
}
