export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function fail(error) {
  return { ok: false, error };
}

function parseMoney(raw, label) {
  let number;
  if (typeof raw === 'number') {
    number = raw;
  } else if (typeof raw === 'string' && /^-?\d+(\.\d+)?$/.test(raw.trim())) {
    number = Number(raw.trim());
  } else {
    return { ok: false, error: `${label} must be a number` };
  }
  if (!Number.isFinite(number) || number < 0 || number > 1_000_000) {
    return { ok: false, error: `${label} must be between 0 and 1,000,000` };
  }
  return { ok: true, value: Math.round((number + Number.EPSILON) * 100) / 100 };
}

function parseQuantity(raw) {
  let number;
  if (typeof raw === 'number') {
    if (!Number.isInteger(raw)) {
      return { ok: false, error: 'Quantity must be a whole number between 0 and 1,000,000' };
    }
    number = raw;
  } else if (typeof raw === 'string' && /^-?\d+$/.test(raw.trim())) {
    number = Number(raw.trim());
  } else {
    return { ok: false, error: 'Quantity must be a whole number between 0 and 1,000,000' };
  }
  if (!Number.isInteger(number) || number < 0 || number > 1_000_000) {
    return { ok: false, error: 'Quantity must be a whole number between 0 and 1,000,000' };
  }
  return { ok: true, value: number };
}

const MAX_IMAGE_LENGTH = 2_500_000;

export function validateImageUrl(raw) {
  if (raw === undefined || raw === null) return { ok: true, value: '' };
  if (typeof raw !== 'string') return { ok: false, error: 'Image URL must be text' };
  const imageUrl = raw.trim();
  if (!imageUrl) return { ok: true, value: '' };
  if (imageUrl.length > MAX_IMAGE_LENGTH) {
    return {
      ok: false,
      error: 'Image is too large. Use an image under about 1.8 MB or paste an image URL.',
    };
  }
  const isHttp = /^https?:\/\/[^\s]+$/i.test(imageUrl);
  const isLocal =
    /^\/images\/[A-Za-z0-9._/-]+$/.test(imageUrl) && !imageUrl.includes('..');
  const isUpload = /^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=\s]+$/i.test(
    imageUrl
  );
  if (!isHttp && !isLocal && !isUpload) {
    return {
      ok: false,
      error:
        'Image must be an http(s) URL, an uploaded image (PNG, JPG, WebP or GIF) or a local /images/ path',
    };
  }
  return { ok: true, value: imageUrl };
}

export function validateProduct(body) {
  if (!isPlainObject(body)) return fail('Request body must be a JSON object');

  const name = typeof body.name === 'string' ? body.name.trim() : '';
  if (name.length < 2 || name.length > 100) {
    return fail('Product name must be between 2 and 100 characters');
  }

  const description = typeof body.description === 'string' ? body.description.trim() : '';
  if (description.length < 10 || description.length > 2000) {
    return fail('Description must be between 10 and 2000 characters');
  }

  const category = typeof body.category === 'string' ? body.category.trim() : '';
  if (category.length < 2 || category.length > 50) {
    return fail('Category must be between 2 and 50 characters');
  }

  const costPrice = parseMoney(body.costPrice, 'Cost price');
  if (!costPrice.ok) return fail(costPrice.error);

  const salePrice = parseMoney(body.salePrice, 'Sale price');
  if (!salePrice.ok) return fail(salePrice.error);

  const quantity = parseQuantity(body.quantity);
  if (!quantity.ok) return fail(quantity.error);

  const imageUrl = validateImageUrl(body.imageUrl);
  if (!imageUrl.ok) return fail(imageUrl.error);

  return {
    ok: true,
    value: {
      name,
      description,
      category,
      costPrice: costPrice.value,
      salePrice: salePrice.value,
      quantity: quantity.value,
      imageUrl: imageUrl.value,
    },
  };
}
