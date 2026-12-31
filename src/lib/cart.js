export const FREE_SHIPPING_THRESHOLD = 75;
export const SHIPPING_FEE = 6.99;
export const emptyCart = { items: [] };

export function normalizeCartItems(raw) {
  if (!Array.isArray(raw)) return [];
  const items = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue;
    const id = Number(entry.id);
    const price = Number(entry.price);
    const stock = Math.floor(Number(entry.stock));
    const quantity = Math.floor(Number(entry.quantity));
    if (!Number.isInteger(id) || id < 1 || !Number.isFinite(price) || price < 0) continue;
    if (!Number.isFinite(stock) || stock < 1 || !Number.isFinite(quantity) || quantity < 1) {
      continue;
    }
    if (items.some((item) => item.id === id)) continue;
    items.push({
      id,
      name: typeof entry.name === 'string' && entry.name ? entry.name : 'Product',
      price,
      imageUrl: typeof entry.imageUrl === 'string' ? entry.imageUrl : '',
      stock,
      quantity: Math.min(quantity, stock),
    });
  }
  return items;
}

function toCartLine(item, quantity) {
  return {
    id: item.id,
    name: String(item.name ?? 'Product'),
    price: Number(item.price),
    imageUrl: typeof item.imageUrl === 'string' ? item.imageUrl : '',
    stock: Math.max(0, Math.floor(Number(item.stock))),
    quantity,
  };
}

export function cartReducer(state, action) {
  const items = state?.items ?? [];
  switch (action.type) {
    case 'add': {
      const item = action.item;
      if (!item) return state;
      const stock = Math.max(0, Math.floor(Number(item.stock)));
      const price = Number(item.price);
      const id = Number(item.id);
      if (!Number.isInteger(id) || id < 1 || !Number.isFinite(price) || price < 0) return state;
      if (stock < 1) return state;

      const requested = Math.max(1, Math.floor(Number(action.quantity) || 1));
      const existingIndex = items.findIndex((line) => line.id === id);
      if (existingIndex >= 0) {
        const existing = items[existingIndex];
        const next = items.slice();
        next[existingIndex] = {
          ...existing,
          name: String(item.name ?? existing.name),
          price,
          imageUrl: typeof item.imageUrl === 'string' ? item.imageUrl : existing.imageUrl,
          stock,
          quantity: Math.min(stock, existing.quantity + requested),
        };
        return { items: next };
      }
      return {
        items: [...items, toCartLine(item, Math.min(stock, requested))],
      };
    }
    case 'setQuantity': {
      const index = items.findIndex((line) => line.id === action.id);
      if (index < 0) return state;
      const quantity = Math.floor(Number(action.quantity));
      if (!Number.isFinite(quantity) || quantity <= 0) {
        return { items: items.filter((line) => line.id !== action.id) };
      }
      const line = items[index];
      const clamped = Math.min(line.stock, Math.max(1, quantity));
      if (clamped === line.quantity) return state;
      const next = items.slice();
      next[index] = { ...line, quantity: clamped };
      return { items: next };
    }
    case 'remove': {
      if (!items.some((line) => line.id === action.id)) return state;
      return { items: items.filter((line) => line.id !== action.id) };
    }
    case 'clear':
      return { items: [] };
    default:
      return state;
  }
}

export function cartCount(items) {
  return items.reduce((sum, item) => sum + item.quantity, 0);
}

export function cartSubtotal(items) {
  const cents = items.reduce(
    (sum, item) => sum + Math.round(item.price * 100) * item.quantity,
    0
  );
  return cents / 100;
}

export function shippingFor(
  subtotal,
  { threshold = FREE_SHIPPING_THRESHOLD, fee = SHIPPING_FEE } = {}
) {
  const amount = Number(subtotal);
  if (!Number.isFinite(amount) || amount <= 0) return 0;
  const limit = Number.isFinite(Number(threshold)) && Number(threshold) >= 0 ? Number(threshold) : FREE_SHIPPING_THRESHOLD;
  const charge = Number.isFinite(Number(fee)) && Number(fee) >= 0 ? Number(fee) : SHIPPING_FEE;
  return amount >= limit ? 0 : charge;
}
