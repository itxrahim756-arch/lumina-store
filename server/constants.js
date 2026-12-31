export const ORDER_STATUSES = [
  'placed',
  'processing',
  'shipped',
  'out_for_delivery',
  'delivered',
  'cancelled',
];

export const NEXT_STATUS = {
  placed: 'processing',
  processing: 'shipped',
  shipped: 'out_for_delivery',
  out_for_delivery: 'delivered',
  delivered: null,
  cancelled: null,
};

export const STATUS_TRANSITIONS = {
  placed: ['processing', 'cancelled'],
  processing: ['shipped', 'cancelled'],
  shipped: ['out_for_delivery'],
  out_for_delivery: ['delivered'],
  delivered: [],
  cancelled: [],
};

export const STATUS_NOTES = {
  placed: 'Order placed successfully.',
  processing: 'We are preparing your order.',
  shipped: 'Your parcel has been handed to the courier.',
  out_for_delivery: 'Your order is out for delivery today.',
  delivered: 'Delivered. Enjoy your order!',
  cancelled: 'This order was cancelled.',
};

export const PAYMENT_METHODS = ['card', 'upi', 'netbanking', 'cod'];

export const PAYMENT_LABELS = {
  card: 'Credit / Debit Card',
  upi: 'UPI',
  netbanking: 'Net Banking',
  cod: 'Cash on Delivery',
};

export const FREE_SHIPPING_THRESHOLD_CENTS = 7500;
export const SHIPPING_FEE_CENTS = 699;
export const LOW_STOCK_THRESHOLD = 5;

export const PRODUCT_CATEGORIES = ['Tech', 'Fashion', 'Home', 'Accessories'];

export const DEFAULT_SETTINGS = {
  storeName: 'Lumina',
  tagline: 'Everyday things, thoughtfully chosen.',
  supportEmail: 'hello@lumina.example',
  announcement: 'Demo store — no real payments',
  freeShippingThreshold: 75,
  shippingFee: 6.99,
  lowStockThreshold: 5,
};
