// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CesiumWidget } from 'cesium';
import { Draw } from './draw';

/** Just enough of the globe to hold a drawing. */
function fake() {
  // Only the camera matters here, and jsdom cannot draw.
  vi.spyOn(Draw.prototype as unknown as { render(): void }, 'render').mockImplementation(() => {});
  const controller = { inertiaSpin: 0.9, inertiaTranslate: 0.8, enableInputs: true };
  const viewer = {
    canvas: document.createElement('canvas'),
    isDestroyed: () => false,
    scene: {
      primitives: { add: (p: unknown) => p, remove: () => {} },
      screenSpaceCameraController: controller,
      postRender: { addEventListener: () => () => {} },
      globe: { getHeight: () => 0 },
    },
  };
  return { controller, draw: new Draw(viewer as unknown as CesiumWidget) };
}

const box = { north: 52.1, south: 52, east: 5.1, west: 5 };
const drag = (draw: Draw) => {
  const inside = draw as unknown as { dragging?: string; release(): void };
  inside.dragging = 'corner';
  inside.release();
};

describe('gliding after editing', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('stays off until the glide of the last drag has died out', () => {
    const { controller, draw } = fake();
    draw.editOverlay(box, 0);
    drag(draw);
    vi.advanceTimersByTime(300);
    draw.stop();
    expect(controller).toMatchObject({ inertiaSpin: 1, inertiaTranslate: 1 });
    vi.advanceTimersByTime(5000);
    expect(controller).toMatchObject({ inertiaSpin: 0.9, inertiaTranslate: 0.8 });
  });

  it('comes back at once when nothing was dragged', () => {
    const { controller, draw } = fake();
    draw.editOverlay(box, 0);
    draw.stop();
    expect(controller).toMatchObject({ inertiaSpin: 0.9, inertiaTranslate: 0.8 });
  });

  it('stays off when editing starts again in the meantime', () => {
    const { controller, draw } = fake();
    draw.editOverlay(box, 0);
    drag(draw);
    draw.stop();
    draw.editOverlay(box, 0);
    vi.advanceTimersByTime(10_000);
    expect(controller.inertiaSpin).toBe(1);
    draw.stop();
    expect(controller.inertiaSpin).toBe(0.9);
  });
});
