/**
 * Cesium draws every screen refresh, also when nothing changes, which keeps the graphics chip busy.
 * This draws only when the camera moves, shortly after input, while something is being made or
 * loaded, and once a second for changes that none of those notice.
 */
const AFTER_INPUT_MS = 1000;
const HEARTBEAT_MS = 1000;
const INPUT = ['pointerdown', 'pointermove', 'pointerup', 'wheel', 'keydown', 'keyup', 'input', 'change', 'click', 'drop', 'resize', 'focus'];

interface Event {
  addEventListener(listener: () => void): () => void;
}

export interface Renderable {
  requestRenderMode: boolean;
  requestRender(): void;
  preUpdate: Event;
  postRender: Event;
  globe: { tilesLoaded: boolean };
  primitives: Collection;
}

interface Collection {
  length: number;
  get(index: number): unknown;
}

/** A shape that is shown and not built yet; it only gets further while frames are drawn. */
function building(item: unknown): boolean {
  const { show, ready, length, get } = item as { show?: boolean; ready?: boolean; length?: number; get?: unknown };
  if (show === false) return false;
  // A list of things: only its members count.
  if (typeof get !== 'function' || length === undefined) return ready === false;
  const collection = item as Collection;
  for (let i = 0; i < collection.length; i++) if (building(collection.get(i))) return true;
  return false;
}

export function renderWhenNeeded(scene: Renderable, input: EventTarget = window) {
  scene.requestRenderMode = true;
  let awakeUntil = 0;
  let drawn = 0;
  const wake = () => void (awakeUntil = Date.now() + AFTER_INPUT_MS);
  for (const type of INPUT) input.addEventListener(type, wake, { capture: true, passive: true });
  const stopped = [
    scene.postRender.addEventListener(() => (drawn = Date.now())),
    scene.preUpdate.addEventListener(() => {
      const now = Date.now();
      if (now < awakeUntil || now - drawn >= HEARTBEAT_MS || !scene.globe.tilesLoaded || building(scene.primitives)) scene.requestRender();
    }),
  ];
  return () => {
    for (const type of INPUT) input.removeEventListener(type, wake, { capture: true });
    for (const stop of stopped) stop();
  };
}
