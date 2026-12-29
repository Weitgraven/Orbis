// @vitest-environment jsdom
/// <reference types="vite/client" />
import { describe, expect, it } from 'vitest';
import { parseKml, serialize } from '../kml/parse';
import { walk } from '../kml/tree';
import type { Feature } from '../kml/model';
import { cameraPose, type Pose } from './pose';
import { readTour } from './read';
import { timeline, type Stop } from './timeline';
import text from '../../tests/fixtures/tour.kml?raw';

const doc = () => parseKml(text);
const tourOf = (root: Feature) => {
  let found: Feature | undefined;
  walk(root, (f) => void (f.kind === 'tour' && (found = f)));
  return found!;
};

const pose = (lon: number, extra: Partial<Pose> = {}): Pose => ({ lon, lat: 52, height: 1000, heading: 0, pitch: -90, roll: 0, ...extra });
const fly = (duration: number, to: Pose, smooth = false): Stop => ({ type: 'fly', duration, smooth, pose: to });

describe('reading a tour', () => {
  it('is a feature of its own, and stays in the file', () => {
    const kml = doc();
    expect(tourOf(kml.root).name).toBe('Utrecht en Rotterdam');
    expect([...kml.warnings]).toEqual([]);
    expect(serialize(kml)).toContain('gx:SoundCue');
  });

  it('reads the playlist in order and says what is not played', () => {
    const tour = readTour(tourOf(doc().root).source);
    expect(tour.steps.map((s) => s.type)).toEqual(['fly', 'update', 'wait', 'pause', 'update', 'fly', 'fly']);
    expect(tour.steps[0]).toMatchObject({ duration: 4, smooth: false, view: { type: 'lookAt', tilt: 60, range: 900, altitudeMode: 'clampToGround' } });
    expect(tour.steps[5]).toMatchObject({ smooth: true, view: { type: 'camera', alt: 3000, altitudeMode: 'absolute' } });
    expect(tour.steps[4]).toMatchObject({ changes: [{ target: 'dom', balloon: false }, { target: 'euromast', visible: true }] });
    expect([...tour.skipped]).toEqual(['SoundCue']);
  });
});

describe('camera pose', () => {
  const view = { lon: 5, lat: 52, alt: 0, heading: 0, tilt: 0, roll: 0, range: 1000, altitudeMode: 'clampToGround' as const };

  it('looks straight down from the range above the point', () => {
    const at = cameraPose({ type: 'lookAt', ...view }, 40);
    expect(at.lon).toBeCloseTo(5, 6);
    expect(at.lat).toBeCloseTo(52, 6);
    expect(at.height).toBeCloseTo(1040, 0);
    expect(at.pitch).toBeCloseTo(-90, 1);
    expect(at.heading).toBeCloseTo(0, 1);
  });

  it('stands behind the point when tilted', () => {
    const north = cameraPose({ type: 'lookAt', ...view, tilt: 60 }, 0);
    expect(north.lat).toBeLessThan(52);
    expect(north.height).toBeCloseTo(500, 0);
    expect(north.pitch).toBeCloseTo(-30, 0);
    const east = cameraPose({ type: 'lookAt', ...view, tilt: 60, heading: 90 }, 0);
    expect(east.lon).toBeLessThan(5);
    expect(east.heading).toBeCloseTo(90, 0);
  });

  it('keeps the heading when looking down', () => {
    expect(cameraPose({ type: 'lookAt', ...view, heading: 135 }, 0).heading).toBeCloseTo(135, 1);
  });

  it('puts a Camera where it says, with the height converted', () => {
    const at = cameraPose({ type: 'camera', ...view, alt: 3000, tilt: 70, heading: 240, altitudeMode: 'absolute' }, 40);
    expect(at).toMatchObject({ lon: 5, lat: 52, heading: 240, pitch: -20 });
    // Sea level lies about 43 m above the ellipsoid here.
    expect(at.height).toBeGreaterThan(3040);
    expect(at.height).toBeLessThan(3050);
    expect(cameraPose({ type: 'camera', ...view, alt: 100, altitudeMode: 'relativeToGround' }, 40).height).toBe(140);
  });
});

describe('timeline', () => {
  const start = pose(4);

  it('flies, waits and ends at the last view', () => {
    const t = timeline([fly(4, pose(5)), { type: 'wait', duration: 2 }], start);
    expect(t.duration).toBe(6);
    expect(t.poseAt(0).lon).toBeCloseTo(4);
    expect(t.poseAt(2).lon).toBeCloseTo(4.5);
    expect(t.poseAt(4).lon).toBeCloseTo(5);
    expect(t.poseAt(99).lon).toBeCloseTo(5);
  });

  it('starts and ends a bounce flight at rest and rises on the way', () => {
    const t = timeline([fly(4, pose(6))], start);
    expect(t.poseAt(0.1).lon - 4).toBeLessThan(0.01);
    expect(t.poseAt(2).height).toBeGreaterThan(10_000);
    expect(t.poseAt(4).height).toBeCloseTo(1000);
  });

  it('flies through the point between two smooth flights without stopping', () => {
    const t = timeline([fly(4, pose(5), true), fly(4, pose(6), true)], start);
    const speed = t.poseAt(4.05).lon - t.poseAt(3.95).lon;
    expect(speed).toBeCloseTo(0.025, 3);
    expect(t.poseAt(4).lon).toBeCloseTo(5);
    expect(t.poseAt(4).height).toBeCloseTo(1000);
  });

  it('turns the short way round', () => {
    const t = timeline([fly(2, pose(4, { heading: 10 }), true)], pose(4, { heading: 350 }));
    expect(t.poseAt(1).heading % 360).toBeCloseTo(0);
  });

  it('jumps when a flight takes no time', () => {
    const t = timeline([fly(0, pose(8)), { type: 'wait', duration: 1 }], start);
    expect(t.poseAt(0).lon).toBeCloseTo(8);
  });

  it('holds the changes made so far, also after going back', () => {
    const t = timeline(
      [
        { type: 'update', delay: 0, changes: [{ target: 'a', balloon: true, visible: false }] },
        { type: 'wait', duration: 5 },
        { type: 'update', delay: 1, changes: [{ target: 'a', balloon: false }] },
        { type: 'wait', duration: 5 },
      ],
      start,
    );
    expect(t.changesAt(0)).toEqual({ balloon: 'a', visible: new Map([['a', false]]) });
    expect(t.changesAt(5.5).balloon).toBe('a');
    expect(t.changesAt(6).balloon).toBeUndefined();
    expect(t.changesAt(2).balloon).toBe('a');
  });

  it('keeps back what comes after a pause until the tour goes on', () => {
    const t = timeline([{ type: 'wait', duration: 3 }, { type: 'pause' }, { type: 'update', delay: 0, changes: [{ target: 'a', balloon: true }] }], start);
    const pause = t.pauseBetween(0, t.duration)!;
    expect(t.changesAt(pause).balloon).toBeUndefined();
    expect(t.changesAt(t.duration).balloon).toBe('a');
  });

  it('finds the next pause between two moments', () => {
    const t = timeline([{ type: 'wait', duration: 3 }, { type: 'pause' }, { type: 'wait', duration: 3 }], start);
    expect(t.pauseBetween(2, 4)).toBe(3);
    expect(t.pauseBetween(3, 4)).toBeUndefined();
    expect(t.pauseBetween(0, 2)).toBeUndefined();
  });
});
