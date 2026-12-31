import { describe, expect, it } from 'vitest';
import { defaultSettings, parseSettings, resolutionScaleFor } from './settings';

describe('resolutionScaleFor (CesiumJS renders at devicePixelRatio x scale)', () => {
  it.each([
    [1, 2, 0.5],
    [1.5, 2, 0.75],
    [2, 2, 1],
    [2, 1, 1],
    [1.5, 1.25, 1],
  ])('sharpness %s on a %sx screen', (sharpness, dpr, scale) => {
    expect(resolutionScaleFor(sharpness, dpr)).toBeCloseTo(scale);
  });
});

describe('parseSettings', () => {
  it('uses the defaults when nothing or garbage is stored', () => {
    expect(parseSettings(null)).toEqual(defaultSettings);
    expect(parseSettings('{')).toEqual(defaultSettings);
  });
  it('keeps valid values and drops invalid ones', () => {
    const settings = parseSettings('{"sharpness":1.5,"worldImagery":"bing","showBuildings":false}');
    expect(settings).toEqual({ ...defaultSettings, sharpness: 1.5, showBuildings: false });
  });
});

describe('the units setting', () => {
  it('accepts "system" and refuses anything unknown', () => {
    expect(parseSettings('{"units":"system"}').units).toBe('system');
    expect(parseSettings('{"units":"furlongs"}').units).toBe('metric');
  });
});

describe('layout setting', () => {
  it('floats by default and keeps a stored rail choice', () => {
    expect(parseSettings(null).layout).toBe('float');
    expect(parseSettings('{"layout":"rail"}').layout).toBe('rail');
    expect(parseSettings('{"layout":"other"}').layout).toBe('float');
  });
});

describe('layout', () => {
  it('keeps the black and white design when chosen', () => {
    expect(parseSettings('{"layout":"max"}').layout).toBe('max');
    expect(parseSettings('{"layout":"other"}').layout).toBe('float');
  });
});

describe('place names', () => {
  it('are shown unless switched off', () => {
    expect(parseSettings(null).showNames).toBe(true);
    expect(parseSettings('{"showNames":false}').showNames).toBe(false);
  });
});
