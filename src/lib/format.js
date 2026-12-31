const usd = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
});

const STATUS_LABELS = {
  placed: 'Order placed',
  processing: 'Processing',
  shipped: 'Shipped',
  out_for_delivery: 'Out for delivery',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};

const PAYMENT_LABELS = {
  card: 'Credit / Debit Card',
  upi: 'UPI',
  netbanking: 'Net Banking',
  cod: 'Cash on Delivery',
};

const PAYMENT_STATUS_LABELS = {
  paid: 'Paid',
  pending: 'Payment pending',
  refunded: 'Refunded',
};

export function formatMoney(value) {
  const amount = Number(value);
  return usd.format(Number.isFinite(amount) ? amount : 0);
}

const usdWhole = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

/** "$75" for whole amounts, "$6.99" otherwise — handy for shipping copy. */
export function formatMoneyShort(value) {
  const amount = Number(value);
  const safe = Number.isFinite(amount) ? amount : 0;
  return Number.isInteger(safe) ? usdWhole.format(safe) : usd.format(safe);
}

export function formatDate(value, { withTime = false } = {}) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  const options = { month: 'short', day: 'numeric', year: 'numeric' };
  if (withTime) {
    options.hour = 'numeric';
    options.minute = '2-digit';
  }
  return date.toLocaleDateString('en-US', options);
}

export function formatShortDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function orderCode(id) {
  return `ORD-${String(id).padStart(4, '0')}`;
}

export function statusLabel(status) {
  return STATUS_LABELS[status] ?? status;
}

export function paymentLabel(method) {
  return PAYMENT_LABELS[method] ?? method;
}

export function paymentStatusLabel(status) {
  return PAYMENT_STATUS_LABELS[status] ?? status;
}

export function isEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value ?? '').trim());
}
