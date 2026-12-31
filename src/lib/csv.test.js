import test from 'node:test';
import assert from 'node:assert/strict';
import { csvEscape, timestampForFilename, toCsv } from './csv.js';

test('csvEscape leaves plain values alone and quotes special characters', () => {
  assert.equal(csvEscape('Lumina'), 'Lumina');
  assert.equal(csvEscape(42), '42');
  assert.equal(csvEscape(null), '');
  assert.equal(csvEscape('a,b'), '"a,b"');
  assert.equal(csvEscape('say "hi"'), '"say ""hi"""');
  assert.equal(csvEscape('line\nbreak'), '"line\nbreak"');
});

test('toCsv joins rows with CRLF and escapes each cell', () => {
  const csv = toCsv([
    ['Order', 'Customer', 'Total'],
    ['ORD-0001', 'Chen, Maya', 125.5],
  ]);
  assert.equal(csv, 'Order,Customer,Total\r\nORD-0001,"Chen, Maya",125.5');
});

test('timestampForFilename pads month and day', () => {
  assert.equal(timestampForFilename(new Date(2026, 0, 5)), '2026-01-05');
  assert.equal(timestampForFilename(new Date(2026, 11, 30)), '2026-12-30');
});
