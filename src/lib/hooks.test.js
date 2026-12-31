import test from 'node:test';
import assert from 'node:assert/strict';
import { isBackdropPress } from './hooks.js';

function fakeScrollable(overrides = {}) {
  // A 1280x640 viewport whose scrollable content is 903px tall and whose
  // classic scrollbar gutter occupies the 15px to the right of clientWidth.
  const element = {
    clientWidth: 1265,
    clientHeight: 640,
    getBoundingClientRect: () => ({ left: 0, top: 0, right: 1280, bottom: 640 }),
    ...overrides,
  };
  return element;
}

const pressEvent = (element, { target = element, clientX = 100, clientY = 100 } = {}) => ({
  target,
  currentTarget: element,
  clientX,
  clientY,
});

test('isBackdropPress accepts a press directly on the backdrop content area', () => {
  const backdrop = fakeScrollable();
  assert.equal(isBackdropPress(pressEvent(backdrop, { clientX: 5, clientY: 5 })), true);
  assert.equal(isBackdropPress(pressEvent(backdrop, { clientX: 1265, clientY: 639 })), true);
});

test('isBackdropPress ignores presses inside a child (the dialog itself)', () => {
  const backdrop = fakeScrollable();
  const dialog = { tagName: 'DIV' };
  assert.equal(isBackdropPress(pressEvent(backdrop, { target: dialog })), false);
});

test('isBackdropPress ignores presses on the vertical scrollbar gutter', () => {
  const backdrop = fakeScrollable();
  // Gutter sits between clientWidth (1265) and offsetWidth (1280).
  assert.equal(isBackdropPress(pressEvent(backdrop, { clientX: 1266, clientY: 200 })), false);
  assert.equal(isBackdropPress(pressEvent(backdrop, { clientX: 1279, clientY: 600 })), false);
});

test('isBackdropPress ignores presses on the horizontal scrollbar gutter', () => {
  const backdrop = fakeScrollable({ clientHeight: 625 });
  assert.equal(isBackdropPress(pressEvent(backdrop, { clientX: 100, clientY: 630 })), false);
});

test('isBackdropPress stays correct on a tall backdrop wrapper that has been scrolled', () => {
  // The wrapper is 903px tall inside the 640px scroll viewport. After the
  // overlay scrolls down 263px its top edge is at -263 and its client area
  // still ends exactly at the viewport bottom.
  const backdrop = fakeScrollable({
    clientWidth: 1280,
    clientHeight: 903,
    getBoundingClientRect: () => ({ left: 0, top: -263, right: 1280, bottom: 640 }),
  });
  assert.equal(isBackdropPress(pressEvent(backdrop, { clientX: 600, clientY: 620 })), true);
  assert.equal(isBackdropPress(pressEvent(backdrop, { clientX: 600, clientY: -300 })), false);
});

test('isBackdropPress tolerates events without a currentTarget', () => {
  assert.equal(isBackdropPress({ target: null, currentTarget: null, clientX: 0, clientY: 0 }), false);
});
