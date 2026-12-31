import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatMoney,
  formatMoneyShort,
  orderCode,
  paymentLabel,
  paymentStatusLabel,
  statusLabel,
} from './format.js';

test('formatMoney renders USD values with two decimals', () => {
  assert.equal(formatMoney(0), '$0.00');
  assert.equal(formatMoney(6.99), '$6.99');
  assert.equal(formatMoney(1234.5), '$1,234.50');
  assert.equal(formatMoney('81.49'), '$81.49');
  assert.equal(formatMoney(undefined), '$0.00');
});

test('formatMoneyShort drops cents for whole amounts and keeps them otherwise', () => {
  assert.equal(formatMoneyShort(75), '$75');
  assert.equal(formatMoneyShort(0), '$0');
  assert.equal(formatMoneyShort(6.99), '$6.99');
  assert.equal(formatMoneyShort(74.5), '$74.50');
  assert.equal(formatMoneyShort(undefined), '$0');
});

test('orderCode matches the backend display format', () => {
  assert.equal(orderCode(1), 'ORD-0001');
  assert.equal(orderCode(12345), 'ORD-12345');
});

test('labels cover every order, payment and payment-status value', () => {
  assert.equal(statusLabel('placed'), 'Order placed');
  assert.equal(statusLabel('processing'), 'Processing');
  assert.equal(statusLabel('shipped'), 'Shipped');
  assert.equal(statusLabel('out_for_delivery'), 'Out for delivery');
  assert.equal(statusLabel('delivered'), 'Delivered');
  assert.equal(statusLabel('cancelled'), 'Cancelled');
  assert.equal(paymentLabel('card'), 'Credit / Debit Card');
  assert.equal(paymentLabel('upi'), 'UPI');
  assert.equal(paymentLabel('netbanking'), 'Net Banking');
  assert.equal(paymentLabel('cod'), 'Cash on Delivery');
  assert.equal(paymentStatusLabel('paid'), 'Paid');
  assert.equal(paymentStatusLabel('pending'), 'Payment pending');
  assert.equal(paymentStatusLabel('refunded'), 'Refunded');
});
