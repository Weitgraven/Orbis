import { useEffect, useMemo, useRef, type CSSProperties, type PointerEvent } from 'react';
import { formatAltitude, type Units } from '../geo/measure';
import { dialHeight, dialMarks, dialPosition } from '../globe/altitude';
import type { Globe } from '../globe/globe';
import { strings } from '../strings';
import { IconButton } from './IconButton';

/** From space to the street: shows how high the eye is, and takes it to any height by dragging. */
export function Altimeter({ globe, altitude, heading, units }: { globe?: Globe; altitude: number; heading: number; units: Units }) {
  const marks = useMemo(() => dialMarks(units), [units]);
  const frame = useRef(0);
  const goal = useRef(0);
  const at = dialPosition(altitude);

  const stop = () => {
    cancelAnimationFrame(frame.current);
    frame.current = 0;
  };
  useEffect(() => {
    // The mouse on the globe takes over at once.
    window.addEventListener('wheel', stop, { passive: true });
    return () => {
      window.removeEventListener('wheel', stop);
      stop();
    };
  }, []);

  /** Glides there; while dragging, the goal moves along. */
  function goTo(position: number) {
    if (!globe) return;
    goal.current = Math.min(1, Math.max(0, position));
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return void globe.eyeTo(dialHeight(goal.current));
    if (frame.current) return;
    const until = performance.now() + 4000;
    const step = () => {
      const now = dialPosition(globe.eyeAltitude());
      const left = goal.current - now;
      const near = Math.abs(left) < 0.001;
      globe.eyeTo(dialHeight(near ? goal.current : now + left * 0.2));
      // The ground can stop it before the goal.
      frame.current = near || performance.now() > until ? 0 : requestAnimationFrame(step);
    };
    frame.current = requestAnimationFrame(step);
  }

  const drag = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    goTo((box.bottom - event.clientY) / box.height);
  };

  return (
    <div className="altimeter" style={{ '--turn': `${-heading}deg` } as CSSProperties}>
      <IconButton tip className="compass" icon="needle" label={`${strings.northUp} (N)`} disabled={!globe} onClick={() => globe?.northUp()} />
      <IconButton tip icon="zoomOut" label={strings.zoomOut} disabled={!globe} onClick={() => globe?.zoom(-1)} />
      <div
        className="dial"
        role="slider"
        tabIndex={0}
        aria-label={strings.eyeAltitude}
        aria-orientation="vertical"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(at * 100)}
        aria-valuetext={formatAltitude(altitude, units)}
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          drag(e);
        }}
        onPointerMove={(e) => e.currentTarget.hasPointerCapture(e.pointerId) && drag(e)}
        onKeyDown={(e) => {
          const by = { ArrowUp: 0.03, ArrowDown: -0.03, PageUp: 0.15, PageDown: -0.15 }[e.key];
          if (!by) return;
          e.preventDefault();
          goTo((frame.current ? goal.current : at) + by);
        }}
      >
        {marks.map((mark) => (
          <i key={mark.at} className={mark.label ? 'tenfold' : undefined} style={{ bottom: `${mark.at * 100}%` }}>
            {mark.label && <span>{mark.label}</span>}
          </i>
        ))}
        <b style={{ bottom: `${at * 100}%` }}>{formatAltitude(altitude, units)}</b>
      </div>
      <IconButton tip icon="zoomIn" label={strings.zoomIn} disabled={!globe} onClick={() => globe?.zoom(1)} />
    </div>
  );
}
