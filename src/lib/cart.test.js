import test from 'node:test';
import assert from 'node:assert/strict';
import {
  cartCount,
  cartReducer,
  cartSubtotal,
  emptyCart,
  FREE_SHIPPING_THRESHOLD,
  normalizeCartItems,
  shippingFor,
} from './cart.js';

const lamp = {
  id: 1,
  name: 'Studio Arc Task Lamp',
  price: 58,
  imageUrl: '/images/seed/lamp.jpg',
  stock: 3,
};

test('emptyCart has no items and zero totals', () => {
  assert.deepEqual(emptyCart, { items: [] });
  assert.equal(cartCount(emptyCart.items), 0);
  assert.equal(cartSubtotal(emptyCart.items), 0);
  assert.equal(FREE_SHIPPING_THRESHOLD, 75);
});

test('adding an item stores it with quantity clamped to stock', () => {
  const once = cartReducer(emptyCart, { type: 'add', item: lamp, quantity: 2 });
  assert.equal(once.items.length, 1);
  assert.deepEqual(once.items[0], { ...lamp, quantity: 2 });

  const twice = cartReducer(once, { type: 'add', item: lamp, quantity: 5 });
  assert.equal(twice.items.length, 1);
  assert.equal(twice.items[0].quantity, 3);

  const original = emptyCart;
  assert.equal(original.items.length, 0, 'reducer must not mutate the previous state');
});

test('adding a second product keeps both lines and totals in sync', () => {
  const mug = { id: 2, name: 'Mug', price: 24, imageUrl: '', stock: 8 };
  const state = [
    { type: 'add', item: lamp, quantity: 1 },
    { type: 'add', item: mug, quantity: 2 },
  ].reduce(cartReducer, emptyCart);

  assert.equal(state.items.length, 2);
  assert.equal(cartCount(state.items), 3);
  assert.equal(cartSubtotal(state.items), 106);
});

test('out-of-stock products are never added and existing stock is refreshed', () => {
  const unavailable = { ...lamp, quantity: 0, stock: 0 };
  assert.deepEqual(cartReducer(emptyCart, { type: 'add', item: unavailable, quantity: 1 }), emptyCart);

  const state = cartReducer(emptyCart, { type: 'add', item: lamp, quantity: 3 });
  const restockedDown = cartReducer(state, { type: 'add', item: { ...lamp, stock: 2 }, quantity: 1 });
  assert.equal(restockedDown.items[0].quantity, 2);
  assert.equal(restockedDown.items[0].stock, 2);
});

test('setQuantity clamps to stock, removes at zero, and ignores unknown ids', () => {
  const state = cartReducer(emptyCart, { type: 'add', item: lamp, quantity: 1 });

  const raised = cartReducer(state, { type: 'setQuantity', id: 1, quantity: 99 });
  assert.equal(raised.items[0].quantity, 3);

  const removed = cartReducer(raised, { type: 'setQuantity', id: 1, quantity: 0 });
  assert.deepEqual(removed.items, []);

  const unchanged = cartReducer(state, { type: 'setQuantity', id: 42, quantity: 2 });
  assert.equal(unchanged.items.length, 1);
});

test('remove and clear work without touching the old state', () => {
  const state = cartReducer(emptyCart, { type: 'add', item: lamp, quantity: 2 });

  const removed = cartReducer(state, { type: 'remove', id: 1 });
  assert.deepEqual(removed.items, []);
  assert.equal(state.items.length, 1);

  const cleared = cartReducer(state, { type: 'clear' });
  assert.deepEqual(cleared.items, []);
});

test('shippingFor uses defaults but accepts store settings overrides', () => {
  assert.equal(shippingFor(0), 0);
  assert.equal(shippingFor(74.99), 6.99);
  assert.equal(shippingFor(75), 0);
  assert.equal(shippingFor(30, { threshold: 50, fee: 9.99 }), 9.99);
  assert.equal(shippingFor(50, { threshold: 50, fee: 9.99 }), 0);
  assert.equal(shippingFor(1, { threshold: 0, fee: 9.99 }), 0);
  assert.equal(shippingFor(20, { threshold: 'bad', fee: 'bad' }), 6.99);
});

test('normalizeCartItems drops malformed rows and clamps quantities to stock', () => {
  const normalized = normalizeCartItems([
    { ...lamp, quantity: 10 },
    { id: 'bad', price: 10, quantity: 1, stock: 2 },
    { id: 5, name: 'No stock', price: 10, quantity: 1, stock: 0 },
    null,
    { id: 6, name: 'Free', price: -1, quantity: 1, stock: 2 },
    { id: 7, name: 'Mug', price: '24.5', quantity: 2, stock: 4, imageUrl: '' },
  ]);

  assert.equal(normalized.length, 2);
  assert.equal(normalized[0].quantity, 3);
  assert.equal(normalized[1].id, 7);
  assert.equal(normalized[1].price, 24.5);
  assert.deepEqual(normalizeCartItems('not-an-array'), []);
});
