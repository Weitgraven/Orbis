import { expect, test } from 'vitest';
import { isFullScreenKey } from './fullScreen';

const press = (key: string, more: Partial<KeyboardEvent> = {}) =>
  isFullScreenKey({ key, ctrlKey: false, metaKey: false, altKey: false, ...more });

test('F11 and a plain F switch full screen', () => {
  expect(press('F11')).toBe(true);
  expect(press('f')).toBe(true);
  expect(press('F')).toBe(true);
});

test('shortcuts with Ctrl, Cmd or Alt are left to the system', () => {
  expect(press('f', { ctrlKey: true })).toBe(false);
  expect(press('f', { metaKey: true })).toBe(false);
  expect(press('f', { altKey: true })).toBe(false);
  expect(press('g')).toBe(false);
});
