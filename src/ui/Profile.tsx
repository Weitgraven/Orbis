import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { along, climb, formatHeight, formatLength, type LonLat, type Station, type Units } from '../geo/measure';
import { strings } from '../strings';
import { movable } from './movable';
import { PanelHead } from './PanelHead';

const SAMPLES = 240;
const WIDTH = 640;
const HEIGHT = 150;
const PLOT = { left: 56, right: 8, top: 8, bottom: 20 };

type Sample = Station & { height: number };

/** Ground height along a path: one line, with a crosshair that also marks the spot on the globe. */
export function Profile(props: {
  points: LonLat[];
  units: Units;
  sample: (points: LonLat[]) => Promise<number[]>;
  onHover: (at?: LonLat) => void;
  onClose: () => void;
}) {
  const [samples, setSamples] = useState<Sample[] | null>();
  const [hover, setHover] = useState<number>();
  const functions = useRef(props);
  functions.current = props;

  useEffect(() => {
    let current = true;
    const stations = along(props.points, SAMPLES);
    setSamples(undefined);
    setHover(undefined);
    functions.current.sample(stations.map((s) => s.at)).then(
      (heights) => {
        if (!current) return;
        const known = stations.map((s, i) => ({ ...s, height: heights[i]! })).filter((s) => Number.isFinite(s.height));
        setSamples(known.length > 1 ? known : null);
      },
      () => current && setSamples(null),
    );
    return () => {
      current = false;
      functions.current.onHover();
    };
  }, [props.points]);

  const { units } = props;
  let body = <p>{samples === null ? strings.profileFailed : strings.profileLoading}</p>;
  if (samples) {
    const stats = climb(samples.map((s) => s.height));
    const total = samples[samples.length - 1]!.metres;
    const middle = (stats.min + stats.max) / 2;
    // At least 10 m of scale, so that flat land looks flat.
    const range = Math.max(10, stats.max - stats.min);
    const low = middle - range / 2;
    const x = (metres: number) => PLOT.left + (metres / total) * (WIDTH - PLOT.left - PLOT.right);
    const y = (height: number) => PLOT.top + (1 - (height - low) / range) * (HEIGHT - PLOT.top - PLOT.bottom);
    const point = hover === undefined ? undefined : samples[hover];
    const move = (event: PointerEvent<SVGSVGElement>) => {
      const box = event.currentTarget.getBoundingClientRect();
      const metres = ((((event.clientX - box.left) / box.width) * WIDTH - PLOT.left) / (WIDTH - PLOT.left - PLOT.right)) * total;
      let nearest = 0;
      for (let i = 1; i < samples.length; i++) if (Math.abs(samples[i]!.metres - metres) < Math.abs(samples[nearest]!.metres - metres)) nearest = i;
      setHover(nearest);
      props.onHover(samples[nearest]!.at);
    };
    body = (
      <>
        <p className="help">
          {point
            ? `${formatLength(point.metres, units)} · ${formatHeight(point.height, units)}`
            : `${strings.lowest} ${formatHeight(stats.min, units)} · ${strings.highest} ${formatHeight(stats.max, units)} · ${strings.climbUp} ${formatHeight(stats.up, units)} · ${strings.climbDown} ${formatHeight(stats.down, units)}`}
        </p>
        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          role="img"
          aria-label={strings.profile}
          onPointerMove={move}
          onPointerLeave={() => {
            setHover(undefined);
            props.onHover();
          }}
        >
          {[low, middle, low + range].map((height) => (
            <g key={height}>
              <line className="grid" x1={PLOT.left} x2={WIDTH - PLOT.right} y1={y(height)} y2={y(height)} />
              <text x={PLOT.left - 6} y={y(height) + 4} textAnchor="end">
                {formatHeight(height, units)}
              </text>
            </g>
          ))}
          <text x={PLOT.left} y={HEIGHT - 6}>
            0
          </text>
          <text x={WIDTH - PLOT.right} y={HEIGHT - 6} textAnchor="end">
            {formatLength(total, units)}
          </text>
          <polygon className="ground" points={[...samples.map((s) => `${x(s.metres)},${y(s.height)}`), `${x(total)},${HEIGHT - PLOT.bottom}`, `${PLOT.left},${HEIGHT - PLOT.bottom}`].join(' ')} />
          <polyline className="series" points={samples.map((s) => `${x(s.metres)},${y(s.height)}`).join(' ')} />
          {point && (
            <>
              <line className="cross" x1={x(point.metres)} x2={x(point.metres)} y1={PLOT.top} y2={HEIGHT - PLOT.bottom} />
              <circle cx={x(point.metres)} cy={y(point.height)} r={4} />
            </>
          )}
        </svg>
      </>
    );
  }

  return (
    <section className="profile" aria-label={strings.profile} {...movable('profile')}>
      <PanelHead title={strings.profile} onClose={props.onClose} />
      {body}
    </section>
  );
}
