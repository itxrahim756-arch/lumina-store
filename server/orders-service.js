import {
  ORDER_STATUSES,
  PAYMENT_METHODS,
  STATUS_NOTES,
  STATUS_TRANSITIONS,
} from './constants.js';
import { getSettings } from './settings.js';
import { ApiError, isPlainObject } from './validation.js';

const toCents = (amount) => Math.round((Number(amount) + Number.EPSILON) * 100);
const toMoney = (cents) => Math.round(cents) / 100;
const orderCode = (id) => `ORD-${String(id).padStart(4, '0')}`;
const trackingNumber = (id) => `LUM${String(id).padStart(6, '0')}`;

function requiredText(value, label, max) {
  const text = typeof value === 'string' ? value.trim() : '';
  if (!text) throw new ApiError(400, `${label} is required`);
  if (text.length > max) {
    throw new ApiError(400, `${label} must be ${max} characters or fewer`);
  }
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
  if (!isPlainObject(payload)) {
    throw new ApiError(400, 'Request body must be a JSON object');
  }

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
    if (typeof address.line2 !== 'string') {
      throw new ApiError(400, 'Address line 2 must be text');
    }
    line2 = address.line2.trim();
    if (line2.length > 150) {
      throw new ApiError(400, 'Address line 2 must be 150 characters or fewer');
    }
  }
  const city = requiredText(address.city, 'City', 100);
  const state = requiredText(address.state, 'State', 100);
  const postalCode = requiredText(address.postalCode, 'Postal code', 20);
  const country = requiredText(address.country, 'Country', 80);
  const phone = validatePhone(address.phone);

  const paymentMethod =
    typeof payload.paymentMethod === 'string' ? payload.paymentMethod.trim().toLowerCase() : '';
  if (!PAYMENT_METHODS.includes(paymentMethod)) {
    throw new ApiError(400, 'Unsupported payment method');
  }

  if (!Array.isArray(payload.items) || payload.items.length === 0) {
    throw new ApiError(400, 'Order must contain at least one item');
  }
  if (payload.items.length > 50) {
    throw new ApiError(400, 'Order cannot contain more than 50 items');
  }

  const merged = new Map();
  for (const item of payload.items) {
    if (!isPlainObject(item)) {
      throw new ApiError(400, 'Each order item must be an object');
    }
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
    const mergedQuantity = (merged.get(productId) ?? 0) + quantity;
    if (mergedQuantity > 99) {
      throw new ApiError(400, 'Item quantity must be a whole number between 1 and 99');
    }
    merged.set(productId, mergedQuantity);
  }

  return {
    customer: { name, email },
    address: { line1, line2, city, state, postalCode, country, phone },
    paymentMethod,
    items: [...merged.entries()].map(([productId, quantity]) => ({ productId, quantity })),
  };
}

function serializeOrder(db, row) {
  const items = db
    .prepare('SELECT * FROM order_items WHERE order_id = ? ORDER BY id ASC')
    .all(row.id)
    .map((item) => ({
      id: item.id,
      productId: item.product_id,
      name: item.name,
      imageUrl: item.image_url,
      unitPrice: item.unit_price,
      quantity: item.quantity,
      lineTotal: item.line_total,
    }));

  const events = db
    .prepare('SELECT * FROM order_events WHERE order_id = ? ORDER BY created_at ASC, id ASC')
    .all(row.id)
    .map((event) => ({
      id: event.id,
      status: event.status,
      note: event.note,
      createdAt: event.created_at,
    }));

  return {
    id: row.id,
    code: orderCode(row.id),
    trackingNumber: trackingNumber(row.id),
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
    subtotal: row.subtotal,
    shipping: row.shipping,
    total: row.total,
    status: row.status,
    items,
    events,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function getOrderRow(db, id) {
  return db.prepare('SELECT * FROM orders WHERE id = ?').get(id);
}

export function getOrder(db, id) {
  const row = getOrderRow(db, id);
  return row ? serializeOrder(db, row) : undefined;
}

export function listOrders(db, { email } = {}) {
  const trimmed = typeof email === 'string' ? email.trim() : '';
  const rows = trimmed
    ? db
        .prepare(
          'SELECT * FROM orders WHERE lower(customer_email) = lower(?) ORDER BY created_at DESC, id DESC'
        )
        .all(trimmed)
    : db.prepare('SELECT * FROM orders ORDER BY created_at DESC, id DESC').all();
  return rows.map((row) => serializeOrder(db, row));
}

export function createOrder(db, payload) {
  const data = validateOrderPayload(payload);
  const now = new Date().toISOString();
  let orderId;

  db.exec('BEGIN IMMEDIATE');
  try {
    const productStmt = db.prepare('SELECT * FROM products WHERE id = ?');
    const lines = data.items.map(({ productId, quantity }) => {
      const product = productStmt.get(productId);
      if (!product) {
        throw new ApiError(404, `Product ${productId} is no longer available`);
      }
      if (product.quantity < quantity) {
        throw new ApiError(409, `Only ${product.quantity} left in stock for ${product.name}`);
      }
      const unitCents = toCents(product.sale_price);
      const costCents = toCents(product.cost_price);
      return {
        product,
        quantity,
        unitCents,
        costCents,
        lineCents: unitCents * quantity,
      };
    });

    const subtotalCents = lines.reduce((sum, line) => sum + line.lineCents, 0);
    const settings = getSettings(db);
    const freeShippingThresholdCents = toCents(settings.freeShippingThreshold);
    const shippingFeeCents = toCents(settings.shippingFee);
    const shippingCents =
      subtotalCents >= freeShippingThresholdCents ? 0 : shippingFeeCents;
    const totalCents = subtotalCents + shippingCents;
    const paymentStatus = data.paymentMethod === 'cod' ? 'pending' : 'paid';

    const inserted = db
      .prepare(
        `INSERT INTO orders (
          customer_name, customer_email, phone, address_line1, address_line2, city, state,
          postal_code, country, payment_method, payment_status, subtotal, shipping, total,
          status, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'placed', ?, ?)`
      )
      .run(
        data.customer.name,
        data.customer.email,
        data.address.phone,
        data.address.line1,
        data.address.line2,
        data.address.city,
        data.address.state,
        data.address.postalCode,
        data.address.country,
        data.paymentMethod,
        paymentStatus,
        toMoney(subtotalCents),
        toMoney(shippingCents),
        toMoney(totalCents),
        now,
        now
      );
    orderId = Number(inserted.lastInsertRowid);

    const updateProduct = db.prepare(
      'UPDATE products SET quantity = quantity - ?, updated_at = ? WHERE id = ?'
    );
    const insertItem = db.prepare(
      `INSERT INTO order_items (
        order_id, product_id, name, image_url, unit_price, cost_price, quantity, line_total
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const line of lines) {
      updateProduct.run(line.quantity, now, line.product.id);
      insertItem.run(
        orderId,
        line.product.id,
        line.product.name,
        line.product.image_url,
        toMoney(line.unitCents),
        toMoney(line.costCents),
        line.quantity,
        toMoney(line.lineCents)
      );
    }

    db.prepare('INSERT INTO order_events (order_id, status, note, created_at) VALUES (?, ?, ?, ?)').run(
      orderId,
      'placed',
      STATUS_NOTES.placed,
      now
    );
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }

  return getOrder(db, orderId);
}

export function updateOrderStatus(db, id, rawStatus) {
  if (typeof rawStatus !== 'string' || !ORDER_STATUSES.includes(rawStatus)) {
    throw new ApiError(400, `Invalid status. Use one of: ${ORDER_STATUSES.join(', ')}`);
  }
  const row = getOrderRow(db, id);
  if (!row) throw new ApiError(404, 'Order not found');

  const allowed = STATUS_TRANSITIONS[row.status] ?? [];
  if (!allowed.includes(rawStatus)) {
    throw new ApiError(
      409,
      `Cannot change order status from ${row.status} to ${rawStatus}`
    );
  }

  const now = new Date().toISOString();
  const paymentStatus =
    rawStatus === 'cancelled' && row.payment_status === 'paid'
      ? 'refunded'
      : row.payment_status;

  db.exec('BEGIN IMMEDIATE');
  try {
    db.prepare('UPDATE orders SET status = ?, payment_status = ?, updated_at = ? WHERE id = ?').run(
      rawStatus,
      paymentStatus,
      now,
      id
    );
    db.prepare('INSERT INTO order_events (order_id, status, note, created_at) VALUES (?, ?, ?, ?)').run(
      id,
      rawStatus,
      STATUS_NOTES[rawStatus],
      now
    );
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }

  return getOrder(db, id);
}
