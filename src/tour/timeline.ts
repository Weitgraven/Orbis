/** A tour as a function of time: where the camera is, and what has changed. */
import type { Pose } from './pose';
import type { Change } from './read';

export type Stop =
  | { type: 'fly'; duration: number; smooth: boolean; pose: Pose }
  | { type: 'wait'; duration: number }
  | { type: 'pause' }
  | { type: 'update'; delay: number; changes: Change[] };

export interface Changes {
  /** The feature whose balloon is open. */
  balloon?: string;
  visible: Map<string, boolean>;
}

export interface Timeline {
  duration: number;
  poseAt(time: number): Pose;
  changesAt(time: number): Changes;
  /** The first pause after `from` and no later than `to`. */
  pauseBetween(from: number, to: number): number | undefined;
}

const KEYS = ['lon', 'lat', 'height', 'heading', 'pitch', 'roll'] as const;
const ANGLES = new Set<keyof Pose>(['lon', 'heading', 'roll']);
/** A bounce flight climbs by this part of the distance it covers. */
const CLIMB = 0.3;
const MAX_CLIMB = 5_000_000;
/** What follows a pause comes this much later, so that the pause is seen without it. */
const AFTER_PAUSE = 0.01;

interface Segment {
  start: number;
  duration: number;
  from: Pose;
  to: Pose;
  smooth: boolean;
  /** Change per second at both ends; zero is standing still. */
  in: Pose;
  out: Pose;
}

const zero = (): Pose => ({ lon: 0, lat: 0, height: 0, heading: 0, pitch: 0, roll: 0 });

/** The same pose, with its angles written so that the way there from `from` is the short one. */
function near(to: Pose, from: Pose): Pose {
  const result = { ...to };
  for (const key of ANGLES) result[key] = from[key] + ((((to[key] - from[key]) % 360) + 540) % 360) - 180;
  return result;
}

function metres(a: Pose, b: Pose) {
  const radians = Math.PI / 180;
  const x = (b.lon - a.lon) * radians * Math.cos(((a.lat + b.lat) / 2) * radians);
  return Math.hypot(x, (b.lat - a.lat) * radians) * 6_371_000;
}

export function timeline(stops: Stop[], start: Pose): Timeline {
  const segments: Segment[] = [];
  const pauses: number[] = [];
  const updates: { time: number; changes: Change[] }[] = [];
  let time = 0;
  let pose = start;
  /** The flight just before, while nothing has stopped the camera since. */
  let previous: Segment | undefined;

  for (const stop of stops) {
    if (stop.type === 'update') updates.push({ time: time + stop.delay, changes: stop.changes });
    else if (stop.type === 'pause') {
      pauses.push(time);
      time += AFTER_PAUSE;
      previous = undefined;
    } else if (stop.type === 'wait') {
      segments.push({ start: time, duration: stop.duration, from: pose, to: pose, smooth: true, in: zero(), out: zero() });
      time += stop.duration;
      if (stop.duration) previous = undefined;
    } else {
      const to = near(stop.pose, pose);
      const segment: Segment = { start: time, duration: stop.duration, from: pose, to, smooth: stop.smooth, in: zero(), out: zero() };
      // Two smooth flights in a row share their speed at the point between them.
      if (previous && stop.smooth && previous.smooth && previous.duration && stop.duration) {
        for (const key of KEYS) previous.out[key] = segment.in[key] = (to[key] - previous.from[key]) / (previous.duration + stop.duration);
      }
      segments.push(segment);
      time += stop.duration;
      pose = to;
      previous = segment;
    }
  }
  updates.sort((a, b) => a.time - b.time);
  const duration = Math.max(time, updates[updates.length - 1]?.time ?? 0);

  function poseAt(at: number): Pose {
    // Segments that take no time are jumps: they are passed as soon as their moment is reached.
    let segment: Segment | undefined;
    for (const s of segments) {
      if (s.start > at) break;
      segment = s;
      if (at < s.start + s.duration) break;
    }
    if (!segment) return start;
    const { from, to, smooth } = segment;
    const u = segment.duration ? Math.max(0, Math.min(1, (at - segment.start) / segment.duration)) : 1;
    const u2 = u * u;
    const u3 = u2 * u;
    const result = zero();
    for (const key of KEYS) {
      // Cubic Hermite; with both speeds zero this eases in and out.
      result[key] =
        (2 * u3 - 3 * u2 + 1) * from[key] +
        (u3 - 2 * u2 + u) * segment.in[key] * segment.duration +
        (3 * u2 - 2 * u3) * to[key] +
        (u3 - u2) * segment.out[key] * segment.duration;
    }
    if (!smooth) result.height += Math.min(MAX_CLIMB, metres(from, to) * CLIMB) * 4 * u * (1 - u);
    return result;
  }

  function changesAt(at: number): Changes {
    const result: Changes = { visible: new Map() };
    for (const update of updates) {
      if (update.time > at) break;
      for (const { target, balloon, visible } of update.changes) {
        if (balloon) result.balloon = target;
        else if (balloon === false && result.balloon === target) result.balloon = undefined;
        if (visible !== undefined) result.visible.set(target, visible);
      }
    }
    return result;
  }

  return { duration, poseAt, changesAt, pauseBetween: (from, to) => pauses.find((p) => p > from && p <= to) };
}
