/** Windows that can be dragged aside and stay where they were put, also after closing them. */
import type { MouseEvent, PointerEvent } from 'react';

const KEY = 'orbis.windows';
type Point = [number, number];

export function clampPosition([x, y]: Point, [width, height]: Point, [screenWidth, screenHeight]: Point): Point {
  const within = (value: number, most: number) => Math.max(0, Math.min(value, most));
  return [within(x, screenWidth - width), within(y, screenHeight - height)];
}

function saved(): Record<string, Point> {
  try {
    return (JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, Point>) ?? {};
  } catch {
    return {};
  }
}

const store = (id: string, at?: Point) => {
  const all = saved();
  if (at) all[id] = at;
  else delete all[id];
  localStorage.setItem(KEY, JSON.stringify(all));
};

function place(element: HTMLElement, at: Point) {
  element.classList.add('moved');
  const [x, y] = clampPosition(at, [element.offsetWidth, element.offsetHeight], [window.innerWidth, window.innerHeight]);
  element.style.left = `${x}px`;
  element.style.top = `${y}px`;
}

/** The part of a window that is for using, not for dragging it. */
function used(element: HTMLElement, event: PointerEvent | MouseEvent) {
  const target = event.target as Element;
  if (target.closest('button, input, select, textarea, a, label, svg, ol')) return true;
  // What an item says can be selected; only its first line drags the window.
  return !!target.closest('.balloon-body') && event.clientY - element.getBoundingClientRect().top > 44;
}

const refs = new Map<string, (element: HTMLElement | null) => (() => void) | undefined>();

/** Spread on the window: `<section {...movable('ruler')}>`. Double-click puts it back. */
export function movable(id: string) {
  let ref = refs.get(id);
  if (!ref) {
    ref = (element) => {
      if (!element) return undefined;
      const again = () => {
        const at = saved()[id];
        if (at) place(element, at);
      };
      again();
      window.addEventListener('resize', again);
      return () => window.removeEventListener('resize', again);
    };
    refs.set(id, ref);
  }
  return {
    ref,
    'data-movable': true,
    onPointerDown(event: PointerEvent<HTMLElement>) {
      const element = event.currentTarget;
      if (event.button !== 0 || used(element, event)) return;
      const box = element.getBoundingClientRect();
      const from = [event.clientX - box.left, event.clientY - box.top] as const;
      const start = [event.clientX, event.clientY] as const;
      element.setPointerCapture(event.pointerId);
      const move = (e: globalThis.PointerEvent) => {
        // A click that shakes a little is not a drag.
        if (!element.classList.contains('moved') && Math.hypot(e.clientX - start[0], e.clientY - start[1]) < 4) return;
        place(element, [e.clientX - from[0], e.clientY - from[1]]);
      };
      const stop = () => {
        element.removeEventListener('pointermove', move);
        element.removeEventListener('lostpointercapture', stop);
        if (element.classList.contains('moved')) store(id, [parseFloat(element.style.left), parseFloat(element.style.top)]);
      };
      element.addEventListener('pointermove', move);
      element.addEventListener('lostpointercapture', stop);
    },
    onDoubleClick(event: MouseEvent<HTMLElement>) {
      const element = event.currentTarget;
      if (used(element, event)) return;
      store(id);
      element.classList.remove('moved');
      element.style.left = element.style.top = '';
    },
  };
}
