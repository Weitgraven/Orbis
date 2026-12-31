import { useEffect, useRef, useState } from 'react';
import type { Globe } from '../globe/globe';
import type { Feature } from '../kml/model';
import { walk } from '../kml/tree';
import type { Library } from '../library/library';
import { strings } from '../strings';
import { Icon } from './icons';
import { readTour } from '../tour/read';
import { timeline, type Changes, type Timeline } from '../tour/timeline';

interface Props {
  id: string;
  globe: Globe;
  library: Library;
  onBalloon: (id?: string) => void;
  onError: (message: string) => void;
  onClose: () => void;
}

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

/**
 * Shows what the tour has changed by now. This only changes what is on screen, never the file,
 * and the returned function puts everything back.
 */
function presenter(library: Library, id: string, onBalloon: (id?: string) => void) {
  const byXmlId = new Map<string, Feature>();
  for (const root of library.roots) {
    walk(root, (f) => {
      const xml = f.source.getAttribute('id');
      if (xml && f.id.split('-')[0] === id.split('-')[0]) byXmlId.set(xml, f);
    });
  }
  const before = new Map<Feature, boolean>();
  let balloon: string | undefined;
  let shown = '';

  const restore = () => {
    for (const [feature, visible] of before) feature.visible = visible;
    before.clear();
  };
  const show = (changes: Changes) => {
    const key = JSON.stringify([...changes.visible]);
    if (key !== shown) {
      shown = key;
      restore();
      for (const [target, visible] of changes.visible) {
        const feature = byXmlId.get(target);
        if (!feature) continue;
        walk(feature, (f) => {
          if (!before.has(f)) before.set(f, f.visible);
          f.visible = visible;
        });
      }
      library.refresh();
    }
    if (changes.balloon !== balloon) {
      balloon = changes.balloon;
      onBalloon(balloon ? byXmlId.get(balloon)?.id : undefined);
    }
  };
  const end = () => {
    if (balloon) onBalloon(undefined);
    if (!before.size) return;
    restore();
    library.refresh();
  };
  return { show, end };
}

export function TourBar({ id, globe, library, onBalloon, onError, onClose }: Props) {
  const [feature] = useState(() => library.find(id)!.feature);
  const [tour] = useState(() => readTour(feature.source));
  const [line, setLine] = useState<Timeline>();
  const [playing, setPlaying] = useState(true);
  const [time, setTime] = useState(0);
  const at = useRef(0);
  const present = useRef<ReturnType<typeof presenter>>(undefined);

  const seek = (value: number) => {
    at.current = value;
    setTime(value);
    globe.setPose(line!.poseAt(value));
    present.current!.show(line!.changesAt(value));
  };

  useEffect(() => {
    let stopped = false;
    const start = globe.pose();
    present.current = presenter(library, id, onBalloon);
    void globe.tourStops(tour.steps).then(
      (stops) => !stopped && setLine(timeline(stops, start)),
      (error: unknown) => onError(String(error)),
    );
    // Taking the mouse to the globe pauses the tour, so that one can look around.
    const hold = () => setPlaying(false);
    const canvas = globe.viewer.canvas;
    canvas.addEventListener('pointerdown', hold);
    canvas.addEventListener('wheel', hold);
    return () => {
      stopped = true;
      canvas.removeEventListener('pointerdown', hold);
      canvas.removeEventListener('wheel', hold);
      present.current!.end();
    };
  }, []);

  useEffect(() => {
    if (!line || !playing) return;
    let last = performance.now();
    let frame = requestAnimationFrame(function step(now) {
      const next = Math.min(line.duration, at.current + Math.max(0, now - last) / 1000);
      last = now;
      const pause = line.pauseBetween(at.current, next);
      seek(pause ?? next);
      if (pause !== undefined || next >= line.duration) setPlaying(false);
      else frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [line, playing]);

  // Editing the file replaces its features; the tour would then play something that is gone.
  const current = library.find(id)?.feature;
  useEffect(() => {
    if (current !== feature) onClose();
  }, [current]);

  const ended = !!line && time >= line.duration;
  return (
    <section className="tour-bar" aria-label={strings.tour}>
      <header>
        <strong>{feature.name || strings.unnamed}</strong>
        <button aria-label={strings.close} onClick={onClose}>
          <Icon name="close" />
        </button>
      </header>
      {!tour.steps.length ? (
        <p>{strings.emptyTour}</p>
      ) : !line ? (
        <p aria-live="polite">{strings.preparingTour}</p>
      ) : (
        <div className="scrub">
          <button
            onClick={() => {
              if (ended) seek(0);
              setPlaying(ended || !playing);
            }}
          >
            {ended ? strings.restart : playing ? strings.pause : strings.play}
          </button>
          <input
            type="range"
            aria-label={strings.tourPosition}
            min={0}
            max={line.duration}
            step="any"
            value={time}
            onChange={(e) => {
              setPlaying(false);
              seek(Number(e.target.value));
            }}
          />
          <span>
            {clock(time)} / {clock(line.duration)}
          </span>
        </div>
      )}
      {tour.skipped.size > 0 && (
        <p>
          {strings.notPlayed} {[...tour.skipped].join(', ')}
        </p>
      )}
    </section>
  );
}
