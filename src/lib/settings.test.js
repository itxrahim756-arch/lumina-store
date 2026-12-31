import test from 'node:test';
import assert from 'node:assert/strict';
import { FALLBACK_SETTINGS, settingsToForm, validateSettingsForm } from './settings.js';

const validForm = {
  storeName: 'Northstar Supply',
  tagline: 'Made for everyday adventures.',
  supportEmail: 'help@northstar.example',
  announcement: 'Free returns this week',
  freeShippingThreshold: '50.555',
  shippingFee: '4.5',
  lowStockThreshold: '8',
};

test('fallback settings match the server defaults', () => {
  assert.deepEqual(FALLBACK_SETTINGS, {
    storeName: 'Lumina',
    tagline: 'Everyday things, thoughtfully chosen.',
    supportEmail: 'hello@lumina.example',
    announcement: 'Demo store — no real payments',
    freeShippingThreshold: 75,
    shippingFee: 6.99,
    lowStockThreshold: 5,
  });
});

test('validateSettingsForm trims text and normalises numbers', () => {
  const result = validateSettingsForm({
    ...validForm,
    storeName: '  Northstar Supply  ',
    tagline: '  Made for everyday adventures.  ',
    supportEmail: ' help@northstar.example ',
    announcement: '  Free returns this week  ',
  });
  assert.equal(result.ok, true);
  assert.deepEqual(result.value, {
    storeName: 'Northstar Supply',
    tagline: 'Made for everyday adventures.',
    supportEmail: 'help@northstar.example',
    announcement: 'Free returns this week',
    freeShippingThreshold: 50.56,
    shippingFee: 4.5,
    lowStockThreshold: 8,
  });
});

test('validateSettingsForm reports each invalid field', () => {
  const result = validateSettingsForm({
    storeName: 'x',
    tagline: 'a'.repeat(161),
    supportEmail: 'nope',
    announcement: 'b'.repeat(161),
    freeShippingThreshold: '-1',
    shippingFee: 'abc',
    lowStockThreshold: '2.5',
  });
  assert.equal(result.ok, false);
  assert.deepEqual(Object.keys(result.errors).sort(), [
    'announcement',
    'freeShippingThreshold',
    'lowStockThreshold',
    'shippingFee',
    'storeName',
    'supportEmail',
    'tagline',
  ]);
});

test('validateSettingsForm allows blank tagline and announcement and zero thresholds', () => {
  const result = validateSettingsForm({
    ...validForm,
    tagline: '',
    announcement: '',
    freeShippingThreshold: '0',
    shippingFee: '0',
    lowStockThreshold: '0',
  });
  assert.equal(result.ok, true);
  assert.equal(result.value.freeShippingThreshold, 0);
  assert.equal(result.value.shippingFee, 0);
  assert.equal(result.value.lowStockThreshold, 0);
});

test('settingsToForm converts numbers to editable strings', () => {
  const form = settingsToForm(FALLBACK_SETTINGS);
  assert.equal(form.freeShippingThreshold, '75');
  assert.equal(form.shippingFee, '6.99');
  assert.equal(form.lowStockThreshold, '5');
  assert.equal(form.storeName, 'Lumina');
});
