import { describe, expect, it, vi } from 'vitest';
import { renderWhenNeeded } from './idle';

function scene() {
  let tick = () => {};
  const items: { ready?: boolean; show?: boolean }[] = [];
  const fake = {
    requestRenderMode: false,
    requestRender: vi.fn(),
    preUpdate: { addEventListener: (fn: () => void) => ((tick = fn), () => {}) },
    postRender: { addEventListener: (fn: () => void) => ((rendered = fn), () => {}) },
    globe: { tilesLoaded: true },
    primitives: { length: 0, get: (i: number) => items[i]! },
  };
  let rendered = () => {};
  /** One turn of the render loop at a moment; says whether a frame was asked for. */
  const run = (now: number) => {
    vi.setSystemTime(now);
    fake.primitives.length = items.length;
    fake.requestRender.mockClear();
    tick();
    const asked = fake.requestRender.mock.calls.length > 0;
    if (asked) rendered();
    return asked;
  };
  return { fake, items, run };
}

describe('rendering only when needed', () => {
  it('rests between frames when nothing happens, but looks again every second', () => {
    vi.useFakeTimers({ now: 0 });
    const { fake, run } = scene();
    renderWhenNeeded(fake, new EventTarget());
    expect(fake.requestRenderMode).toBe(true);
    expect(run(10_000)).toBe(true);
    expect(run(10_016)).toBe(false);
    expect(run(10_900)).toBe(false);
    expect(run(11_001)).toBe(true);
    vi.useRealTimers();
  });

  it('keeps rendering for a moment after input', () => {
    vi.useFakeTimers({ now: 0 });
    const { fake, run } = scene();
    const input = new EventTarget();
    renderWhenNeeded(fake, input);
    run(10_000);
    input.dispatchEvent(new Event('wheel'));
    expect(run(10_016)).toBe(true);
    vi.setSystemTime(10_016);
    input.dispatchEvent(new Event('wheel'));
    expect(run(10_900)).toBe(true);
    expect(run(11_100)).toBe(false);
    vi.useRealTimers();
  });

  it('keeps rendering while something is still being made or loaded', () => {
    vi.useFakeTimers({ now: 0 });
    const { fake, items, run } = scene();
    renderWhenNeeded(fake, new EventTarget());
    run(10_000);
    items.push({ ready: false, show: true });
    expect(run(10_016)).toBe(true);
    items[0]!.ready = true;
    expect(run(10_032)).toBe(false);
    // What is hidden never gets ready and must not keep the loop going.
    items[0] = { ready: false, show: false };
    expect(run(10_048)).toBe(false);
    // Cesium's collections of icons and names say they are not ready when they are empty.
    items[0] = { ready: false, show: true, length: 0, get: () => undefined } as never;
    expect(run(10_056)).toBe(false);
    fake.globe.tilesLoaded = false;
    expect(run(10_064)).toBe(true);
    vi.useRealTimers();
  });
});
