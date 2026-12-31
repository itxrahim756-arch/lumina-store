import { DEFAULT_SETTINGS } from './constants.js';
import { ApiError, isPlainObject } from './validation.js';

export const SETTING_KEYS = Object.keys(DEFAULT_SETTINGS);

const toCents = (amount) => Math.round((Number(amount) + Number.EPSILON) * 100);
const toMoney = (cents) => Math.round(cents) / 100;
const isEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

/**
 * Settings are stored one row per key in the `settings` table. Values are JSON
 * encoded so numbers keep their type. Missing or unreadable rows fall back to
 * DEFAULT_SETTINGS, which keeps older databases working without a migration.
 */
export function getSettings(db) {
  const settings = { ...DEFAULT_SETTINGS };
  let rows = [];
  try {
    rows = db.prepare('SELECT key, value FROM settings').all();
  } catch {
    return settings;
  }
  for (const row of rows) {
    if (!(row.key in DEFAULT_SETTINGS)) continue;
    try {
      const value = JSON.parse(row.value);
      if (typeof value === typeof DEFAULT_SETTINGS[row.key]) settings[row.key] = value;
    } catch {
      // Ignore corrupt rows and keep the default.
    }
  }
  return settings;
}

export function validateSettingsPatch(patch, current = DEFAULT_SETTINGS) {
  if (!isPlainObject(patch)) {
    throw new ApiError(400, 'Request body must be a JSON object');
  }

  const unknown = Object.keys(patch).filter((key) => !(key in DEFAULT_SETTINGS));
  if (unknown.length > 0) {
    throw new ApiError(400, `Unknown setting: ${unknown[0]}`);
  }

  const next = { ...current };

  if ('storeName' in patch) {
    const value = typeof patch.storeName === 'string' ? patch.storeName.trim() : '';
    if (value.length < 2 || value.length > 60) {
      throw new ApiError(400, 'Store name must be between 2 and 60 characters');
    }
    next.storeName = value;
  }

  if ('tagline' in patch) {
    if (typeof patch.tagline !== 'string') {
      throw new ApiError(400, 'Tagline must be text');
    }
    const value = patch.tagline.trim();
    if (value.length > 160) throw new ApiError(400, 'Tagline must be 160 characters or fewer');
    next.tagline = value;
  }

  if ('supportEmail' in patch) {
    const value = typeof patch.supportEmail === 'string' ? patch.supportEmail.trim() : '';
    if (value.length > 254 || !isEmail(value)) {
      throw new ApiError(400, 'A valid support email address is required');
    }
    next.supportEmail = value;
  }

  if ('announcement' in patch) {
    if (typeof patch.announcement !== 'string') {
      throw new ApiError(400, 'Announcement must be text');
    }
    const value = patch.announcement.trim();
    if (value.length > 160) {
      throw new ApiError(400, 'Announcement must be 160 characters or fewer');
    }
    next.announcement = value;
  }

  if ('freeShippingThreshold' in patch) {
    const value = Number(patch.freeShippingThreshold);
    if (!Number.isFinite(value) || value < 0 || value > 100000) {
      throw new ApiError(400, 'Free shipping threshold must be between 0 and 100,000');
    }
    next.freeShippingThreshold = toMoney(toCents(value));
  }

  if ('shippingFee' in patch) {
    const value = Number(patch.shippingFee);
    if (!Number.isFinite(value) || value < 0 || value > 1000) {
      throw new ApiError(400, 'Shipping fee must be between 0 and 1,000');
    }
    next.shippingFee = toMoney(toCents(value));
  }

  if ('lowStockThreshold' in patch) {
    const value = Number(patch.lowStockThreshold);
    if (!Number.isInteger(value) || value < 0 || value > 1000) {
      throw new ApiError(400, 'Low stock threshold must be a whole number between 0 and 1,000');
    }
    next.lowStockThreshold = value;
  }

  return next;
}

export function updateSettings(db, patch) {
  const current = getSettings(db);
  const next = validateSettingsPatch(patch, current);
  const upsert = db.prepare(
    `INSERT INTO settings (key, value) VALUES (?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`
  );
  db.exec('BEGIN IMMEDIATE');
  try {
    for (const key of SETTING_KEYS) {
      upsert.run(key, JSON.stringify(next[key]));
    }
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
  return next;
}

/**
 * Wipes all store data (orders, order items, events, products, custom settings)
 * and persists `skip_seed = 'true'` so future server restarts stay empty like a
 * brand-new store. Resets AUTOINCREMENT counters when `sqlite_sequence` exists.
 */
export function resetStoreData(db) {
  db.exec('BEGIN IMMEDIATE');
  try {
    db.exec('DELETE FROM order_events;');
    db.exec('DELETE FROM order_items;');
    db.exec('DELETE FROM orders;');
    db.exec('DELETE FROM products;');
    db.exec('DELETE FROM settings;');

    const hasSequence = db
      .prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'sqlite_sequence'")
      .get();
    if (hasSequence) {
      db.exec(
        "DELETE FROM sqlite_sequence WHERE name IN ('order_events', 'order_items', 'orders', 'products');"
      );
    }

    db.prepare('INSERT INTO settings (key, value) VALUES (?, ?)').run('skip_seed', 'true');
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
  return { ...DEFAULT_SETTINGS };
}
