import type { Units } from '../geo/measure';

/** The altitude dial runs from street level to the furthest the globe can be zoomed out. */
export const LOWEST = 50;
export const HIGHEST = 30_000_000;

const span = Math.log(HIGHEST / LOWEST);

/** Where on the dial a height is, 0 at the bottom and 1 at the top; every tenfold takes the same room. */
export const dialPosition = (metres: number) => Math.min(1, Math.max(0, Math.log(Math.max(metres, 1) / LOWEST) / span));

export const dialHeight = (position: number) => LOWEST * Math.exp(Math.min(1, Math.max(0, position)) * span);

export interface Mark {
  at: number;
  /** Only the tenfolds have one. */
  label?: string;
}

const FEET = 0.3048;
/** The tenfolds with a label: the size of the unit in metres, its name, and the numbers in it. */
const LABELS: Record<Units, [number, string, number[]][]> = {
  metric: [[1, 'm', [100]], [1000, 'km', [1, 10, 100, 1000, 10_000]]],
  imperial: [[FEET, 'ft', [1000]], [1609.344, 'mi', [1, 10, 100, 1000, 10_000]]],
  nautical: [[FEET, 'ft', [1000]], [1852, 'NM', [1, 10, 100, 1000, 10_000]]],
};

export function dialMarks(units: Units): Mark[] {
  const marks: Mark[] = [];
  for (const [size, name, values] of LABELS[units])
    for (const value of values) {
      marks.push({ at: dialPosition(value * size), label: `${value.toLocaleString('en')} ${name}` });
      for (let n = 2; n < 10; n++) {
        const metres = value * n * size;
        // Feet stop where miles take over.
        if (metres < HIGHEST && (size !== FEET || metres < 1600)) marks.push({ at: dialPosition(metres) });
      }
    }
  return marks;
}

/** The longest round distance that fits, for the scale bar. */
export function scaleBar(metresPerPixel: number, widest: number, units: Units): { pixels: number; label: string } | undefined {
  if (!(metresPerPixel > 0) || !Number.isFinite(metresPerPixel)) return undefined;
  const metres = metresPerPixel * widest;
  const [size, name] =
    units === 'metric'
      ? metres < 1000 ? [1, 'm'] : [1000, 'km']
      : units === 'imperial'
        ? metres < 1609.344 ? [FEET, 'ft'] : [1609.344, 'mi']
        : metres < 1852 ? [FEET, 'ft'] : [1852, 'NM'];
  const most = metres / size;
  const power = 10 ** Math.floor(Math.log10(most));
  const value = (most >= 5 * power ? 5 : most >= 2 * power ? 2 : 1) * power;
  return { pixels: (value * size) / metresPerPixel, label: `${value.toLocaleString('en', { maximumFractionDigits: 2 })} ${name}` };
}
