import {
  FREE_SHIPPING_THRESHOLD_CENTS,
  SHIPPING_FEE_CENTS,
  STATUS_NOTES,
} from './constants.js';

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

function money(cents) {
  return Math.round(cents) / 100;
}

function daysAgo(days, hours = 0) {
  return new Date(Date.now() - days * 86400000 - hours * 3600000).toISOString();
}

function insertSeedOrders(db, productIds) {
  const orders = [
    {
      customer: { name: 'Maya Chen', email: 'maya.chen@example.com', phone: '555-0101' },
      address: {
        line1: '18 Willow Lane',
        line2: 'Apt 4B',
        city: 'Portland',
        state: 'OR',
        postalCode: '97205',
        country: 'United States',
      },
      paymentMethod: 'card',
      paymentStatus: 'paid',
      status: 'delivered',
      createdAt: daysAgo(5, 1),
      events: [
        ['placed', 5, 1],
        ['processing', 4, 20],
        ['shipped', 3, 18],
        ['out_for_delivery', 1, 8],
        ['delivered', 0, 6],
      ],
      items: [
        { index: 0, quantity: 1 },
        { index: 3, quantity: 2 },
      ],
    },
    {
      customer: { name: 'Daniel Okafor', email: 'daniel.okafor@example.com', phone: '555-0102' },
      address: {
        line1: '72 Maple Street',
        line2: '',
        city: 'Austin',
        state: 'TX',
        postalCode: '78701',
        country: 'United States',
      },
      paymentMethod: 'upi',
      paymentStatus: 'paid',
      status: 'shipped',
      createdAt: daysAgo(3, 2),
      events: [
        ['placed', 3, 2],
        ['processing', 2, 21],
        ['shipped', 1, 6],
      ],
      items: [{ index: 2, quantity: 1 }],
    },
    {
      customer: { name: 'Priya Sharma', email: 'priya.sharma@example.com', phone: '555-0103' },
      address: {
        line1: '44 Cedar Court',
        line2: '',
        city: 'Jersey City',
        state: 'NJ',
        postalCode: '07302',
        country: 'United States',
      },
      paymentMethod: 'cod',
      paymentStatus: 'pending',
      status: 'processing',
      createdAt: daysAgo(1, 3),
      events: [
        ['placed', 1, 3],
        ['processing', 0, 20],
      ],
      items: [
        { index: 1, quantity: 1 },
        { index: 6, quantity: 1 },
      ],
    },
    {
      customer: { name: 'Lucas Meyer', email: 'lucas.meyer@example.com', phone: '555-0104' },
      address: {
        line1: '901 Pine Avenue',
        line2: 'Unit 12',
        city: 'Denver',
        state: 'CO',
        postalCode: '80202',
        country: 'United States',
      },
      paymentMethod: 'card',
      paymentStatus: 'paid',
      status: 'placed',
      createdAt: daysAgo(0, 4),
      events: [['placed', 0, 4]],
      items: [{ index: 5, quantity: 1 }],
    },
    {
      customer: { name: 'Aisha Khan', email: 'aisha.khan@example.com', phone: '555-0105' },
      address: {
        line1: '27 Birch Road',
        line2: '',
        city: 'Chicago',
        state: 'IL',
        postalCode: '60601',
        country: 'United States',
      },
      paymentMethod: 'netbanking',
      paymentStatus: 'refunded',
      status: 'cancelled',
      createdAt: daysAgo(2, 5),
      events: [
        ['placed', 2, 5],
        ['cancelled', 2, 1],
      ],
      items: [{ index: 4, quantity: 1 }],
    },
  ];

  const insertOrder = db.prepare(`
    INSERT INTO orders (
      customer_name, customer_email, phone, address_line1, address_line2, city, state,
      postal_code, country, payment_method, payment_status, subtotal, shipping, total,
      status, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insertItem = db.prepare(`
    INSERT INTO order_items (
      order_id, product_id, name, image_url, unit_price, cost_price, quantity, line_total
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insertEvent = db.prepare(
    'INSERT INTO order_events (order_id, status, note, created_at) VALUES (?, ?, ?, ?)'
  );

  for (const order of orders) {
    let subtotalCents = 0;
    const lines = order.items.map(({ index, quantity }) => {
      const product = SEED_PRODUCTS[index];
      const unitCents = Math.round(product.salePrice * 100);
      const lineCents = unitCents * quantity;
      subtotalCents += lineCents;
      return { product, quantity, unitCents, lineCents };
    });
    const shippingCents =
      subtotalCents >= FREE_SHIPPING_THRESHOLD_CENTS ? 0 : SHIPPING_FEE_CENTS;
    const lastEvent = order.events[order.events.length - 1];
    const updatedAt = daysAgo(lastEvent[1], lastEvent[2]);

    const result = insertOrder.run(
      order.customer.name,
      order.customer.email,
      order.customer.phone,
      order.address.line1,
      order.address.line2,
      order.address.city,
      order.address.state,
      order.address.postalCode,
      order.address.country,
      order.paymentMethod,
      order.paymentStatus,
      money(subtotalCents),
      money(shippingCents),
      money(subtotalCents + shippingCents),
      order.status,
      order.createdAt,
      updatedAt
    );
    const orderId = Number(result.lastInsertRowid);

    for (const line of lines) {
      insertItem.run(
        orderId,
        productIds[line.product.name],
        line.product.name,
        line.product.imageUrl,
        money(line.unitCents),
        line.product.costPrice,
        line.quantity,
        money(line.lineCents)
      );
    }
    for (const [status, days, hours] of order.events) {
      insertEvent.run(orderId, status, STATUS_NOTES[status], daysAgo(days, hours));
    }
  }
}

export function seedDatabase(db) {
  try {
    const skip = db
      .prepare("SELECT value FROM settings WHERE key = 'skip_seed'")
      .get();
    if (skip?.value === 'true') return;
  } catch {
    // Settings table may not exist in older contexts; fall through to normal seeding.
  }
  const productCount = db.prepare('SELECT COUNT(*) AS count FROM products').get().count;
  if (productCount > 0) return;

  const now = new Date().toISOString();
  const insertProduct = db.prepare(`
    INSERT INTO products (name, description, category, image_url, cost_price, sale_price, quantity, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  db.exec('BEGIN');
  try {
    const productIds = {};
    for (const product of SEED_PRODUCTS) {
      const result = insertProduct.run(
        product.name,
        product.description,
        product.category,
        product.imageUrl,
        product.costPrice,
        product.salePrice,
        product.quantity,
        now,
        now
      );
      productIds[product.name] = Number(result.lastInsertRowid);
    }
    const orderCount = db.prepare('SELECT COUNT(*) AS count FROM orders').get().count;
    if (orderCount === 0) insertSeedOrders(db, productIds);
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}
