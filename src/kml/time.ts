/** KML TimeStamp and TimeSpan against a chosen moment. */
import type { Feature } from './model';

type Time = Feature['time'];

/** Milliseconds for a KML dateTime: a year, a month, a day or a full time. */
export function moment(text: string | undefined): number | undefined {
  if (!text || !/^\d{4}(-\d\d(-\d\d(T[\d:.]+(Z|[+-]\d\d:\d\d)?)?)?)?$/.test(text.trim())) return undefined;
  let iso = text.trim();
  if (iso.includes('T') && !/(Z|[+-]\d\d:\d\d)$/.test(iso)) iso += 'Z';
  const value = Date.parse(iso);
  return Number.isNaN(value) ? undefined : value;
}

export function timeRange(roots: Feature[]): [number, number] | undefined {
  let range: [number, number] | undefined;
  const visit = (feature: Feature) => {
    for (const text of [feature.time?.when, feature.time?.begin, feature.time?.end]) {
      const value = moment(text);
      if (value !== undefined) range = range ? [Math.min(range[0], value), Math.max(range[1], value)] : [value, value];
    }
    feature.children.forEach(visit);
  };
  roots.forEach(visit);
  return range;
}

/** A stamp stays from its moment on, so a trail builds up; a span shows while it lasts. */
export function inTime(time: Time, at: number | undefined): boolean {
  if (at === undefined || !time) return true;
  const begin = moment(time.when ?? time.begin);
  const end = moment(time.end);
  return (begin === undefined || begin <= at) && (end === undefined || end >= at);
}
