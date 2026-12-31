export const FALLBACK_SETTINGS = {
  storeName: 'Lumina',
  tagline: 'Everyday things, thoughtfully chosen.',
  supportEmail: 'hello@lumina.example',
  announcement: 'Demo store — no real payments',
  freeShippingThreshold: 75,
  shippingFee: 6.99,
  lowStockThreshold: 5,
};

function parseMoney(raw, { label, max }) {
  const text = String(raw ?? '').trim();
  if (!text) return { ok: false, error: `${label} is required.` };
  if (!/^\d+(\.\d+)?$/.test(text)) {
    return { ok: false, error: 'Enter a valid amount (0 or more).' };
  }
  const value = Number(text);
  if (!Number.isFinite(value) || value > max) {
    return { ok: false, error: `${label} must be between 0 and ${max.toLocaleString('en-US')}.` };
  }
  return { ok: true, value: Math.round((value + Number.EPSILON) * 100) / 100 };
}

/**
 * Validates the settings form before it is sent to PUT /api/settings.
 * Returns { ok, value } or { ok: false, errors }.
 */
export function validateSettingsForm(form) {
  const errors = {};

  const storeName = String(form.storeName ?? '').trim();
  if (storeName.length < 2 || storeName.length > 60) {
    errors.storeName = 'Store name must be between 2 and 60 characters.';
  }

  const tagline = String(form.tagline ?? '').trim();
  if (tagline.length > 160) errors.tagline = 'Tagline must be 160 characters or fewer.';

  const supportEmail = String(form.supportEmail ?? '').trim();
  if (supportEmail.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(supportEmail)) {
    errors.supportEmail = 'Enter a valid support email address.';
  }

  const announcement = String(form.announcement ?? '').trim();
  if (announcement.length > 160) {
    errors.announcement = 'Announcement must be 160 characters or fewer.';
  }

  const threshold = parseMoney(form.freeShippingThreshold, {
    label: 'Free shipping threshold',
    max: 100000,
  });
  if (!threshold.ok) errors.freeShippingThreshold = threshold.error;

  const fee = parseMoney(form.shippingFee, { label: 'Shipping fee', max: 1000 });
  if (!fee.ok) errors.shippingFee = fee.error;

  const lowStockText = String(form.lowStockThreshold ?? '').trim();
  let lowStockThreshold = null;
  if (!/^\d+$/.test(lowStockText)) {
    errors.lowStockThreshold = 'Enter a whole number (0 or more).';
  } else {
    lowStockThreshold = Number(lowStockText);
    if (!Number.isSafeInteger(lowStockThreshold) || lowStockThreshold > 1000) {
      errors.lowStockThreshold = 'Low stock threshold must be between 0 and 1,000.';
    }
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors };

  return {
    ok: true,
    value: {
      storeName,
      tagline,
      supportEmail,
      announcement,
      freeShippingThreshold: threshold.value,
      shippingFee: fee.value,
      lowStockThreshold,
    },
  };
}

export function settingsToForm(settings) {
  const merged = { ...FALLBACK_SETTINGS, ...(settings ?? {}) };
  return {
    storeName: merged.storeName ?? '',
    tagline: merged.tagline ?? '',
    supportEmail: merged.supportEmail ?? '',
    announcement: merged.announcement ?? '',
    freeShippingThreshold: String(merged.freeShippingThreshold ?? ''),
    shippingFee: String(merged.shippingFee ?? ''),
    lowStockThreshold: String(merged.lowStockThreshold ?? ''),
  };
}
