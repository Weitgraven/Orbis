import { describe, expect, it } from 'vitest';
import { regionActive } from './region';
import { screenOverlayStyle } from './screenOverlay';
import { builtinIcon } from './icons';
import { checkState, setVisible } from './tree';
import type { Feature } from './model';

const region = { north: 1, south: 0, east: 1, west: 0, minLodPixels: 128, maxLodPixels: 1024 };

describe('regionActive', () => {
  it.each([
    [100, false],
    [200, true],
    [2000, false],
  ])('at %s pixels', (pixels, active) => expect(regionActive(region, pixels)).toBe(active));
  it('has no upper limit at -1', () => expect(regionActive({ ...region, maxLodPixels: -1 }, 1e9)).toBe(true));
});

describe('screenOverlayStyle', () => {
  const at = (x: number, y: number, xunits = 'fraction', yunits = 'fraction') => ({ x, y, xunits, yunits });
  it('puts the chosen image point on the chosen screen point (KML counts from the bottom)', () => {
    expect(screenOverlayStyle({ overlayXY: at(0, 1), screenXY: at(10, 0.95, 'pixels'), size: at(0, 100, 'pixels', 'pixels') })).toEqual({
      left: '10px', bottom: '95%', width: 'auto', height: '100px', transform: 'translate(-0%, 100%)',
    });
  });
});

describe('builtinIcon', () => {
  it('replaces icons from Google servers with our own, keeping the colour', () => {
    expect(builtinIcon('http://maps.google.com/mapfiles/kml/pushpin/red-pushpin.png')).toEqual([255, 59, 48, 255]);
    expect(builtinIcon('https://maps.gstatic.com/x.png')).toEqual([255, 214, 10, 255]);
    expect(builtinIcon('https://example.com/a.png')).toBeUndefined();
    expect(builtinIcon('files/a.png')).toBeUndefined();
  });
});

describe('tri-state visibility', () => {
  const node = (id: string, children: Feature[] = [], visible = true) => ({ id, children, visible }) as Feature;
  it('shows mixed folders and switches whole branches', () => {
    const a = node('a');
    const b = node('b', [], false);
    const root = node('root', [node('f', [a, b])]);
    expect(checkState(root)).toBe('mixed');
    setVisible(root, 'f', false);
    expect(checkState(root)).toBe('off');
    setVisible(root, 'a', true);
    expect([a.visible, b.visible, checkState(root)]).toEqual([true, false, 'mixed']);
    setVisible(root, 'f', true);
    expect(checkState(root)).toBe('on');
  });
});
