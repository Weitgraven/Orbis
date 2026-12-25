// @vitest-environment jsdom
/// <reference types="vite/client" />
import { describe, expect, it } from 'vitest';
import type { Feature } from './model';
import { parseKml } from './parse';
import { resolveStyle } from './styles';
import text from '../../tests/fixtures/all.kml?raw';

const doc = parseKml(text);
const find = (name: string, from: Feature = doc.root): Feature | undefined =>
  from.name === name ? from : from.children.map((c) => find(name, c)).find(Boolean);
const geometry = (name: string) => find(name)!.geometry!;

describe('parseKml', () => {
  it('builds the folder tree', () => {
    expect(doc.root.kind).toBe('document');
    expect(doc.root.name).toBe('Everything');
    expect(doc.root.open).toBe(true);
    expect(doc.root.children.map((c) => c.kind)).toEqual(['folder', 'folder', 'groundOverlay', 'screenOverlay', 'networkLink', 'unsupported']);
  });
  it('reads a point with its details', () => {
    expect(geometry('Point')).toEqual({ type: 'point', position: [5.1, 52.1, 30], altitudeMode: 'relativeToGround', extrude: true });
    const point = find('Point')!;
    expect(point.description).toBe('<b>Hello</b>');
    expect(point.time).toEqual({ when: '2020-05-01' });
    expect(point.extendedData).toEqual([{ name: 'owner', label: 'Owner', value: 'Ann' }]);
  });
  it('reads lines, polygons with holes, MultiGeometry and tracks', () => {
    expect(geometry('Line')).toMatchObject({ type: 'line', tessellate: true, positions: [[5, 52, 0], [5.1, 52.1, 10], [5.2, 52, 0]] });
    expect(find('Line')!.time).toEqual({ begin: '2019', end: '2021' });
    expect(geometry('Holes')).toMatchObject({ type: 'polygon', altitudeMode: 'absolute' });
    expect((geometry('Holes') as { holes: unknown[] }).holes).toHaveLength(1);
    expect((geometry('Multi') as { parts: { type: string }[] }).parts.map((p) => p.type)).toEqual(['point', 'line']);
    expect(geometry('Track')).toMatchObject({ type: 'track', positions: [[5, 52, 1], [5.01, 52.01, 2]], times: ['2020-01-01T00:00:00Z', '2020-01-01T00:01:00Z'] });
  });
  it('hides everything under a hidden folder', () => {
    expect(find('Inside hidden')!.visible).toBe(false);
    expect(find('Point')!.visible).toBe(true);
  });
  it('reads overlays and network links', () => {
    expect(find('Ground')!.ground).toEqual({ href: 'files/ground.png', north: 52.2, south: 52, east: 5.3, west: 5, rotation: 30, color: [255, 255, 255, 128], drawOrder: 2 });
    expect(find('Legend')!.screen).toMatchObject({ href: 'files/legend.png', screenXY: { x: 10, y: 0.95, xunits: 'pixels', yunits: 'fraction' } });
    expect(find('Live')!.link).toEqual({ href: 'https://example.com/live.kml', refreshMode: 'onInterval', refreshInterval: 60, viewRefreshMode: 'never', viewRefreshTime: 4 });
    expect(find('Live')!.region).toEqual({ north: 53, south: 51, east: 6, west: 4, minLodPixels: 128, maxLodPixels: 1024 });
  });
  it('says what it cannot show', () => {
    expect([...doc.warnings].sort()).toEqual(['Model', 'Tour']);
  });
  it('keeps unknown elements in the source tree', () => {
    expect(find('Point')!.source.getElementsByTagName('x:custom')[0]!.getAttribute('keep')).toBe('me');
  });
});

describe('resolveStyle', () => {
  it('follows StyleMap to the normal style and lets inline values win', () => {
    const style = resolveStyle(doc, find('Point')!);
    expect(style.line).toEqual({ color: [0, 255, 0, 127], width: 2 });
    expect(style.icon).toMatchObject({ href: 'files/pin.png', scale: 1.5, color: [255, 0, 0, 255] });
    expect(style.poly).toEqual({ color: [0, 0, 255, 255], fill: true, outline: false });
  });
  it('has Earth-like defaults', () => {
    const style = resolveStyle(doc, find('Line')!);
    expect(style.line).toEqual({ color: [255, 255, 255, 255], width: 1 });
    expect(style.icon.scale).toBe(1);
  });
});

describe('refused input', () => {
  it.each([
    ['not XML', '<kml><Document>'],
    ['a DOCTYPE (entity attacks)', '<?xml version="1.0"?><!DOCTYPE kml [<!ENTITY a "b">]><kml><Document/></kml>'],
    ['another format', '<gpx/>'],
  ])('%s', (_name, input) => expect(() => parseKml(input)).toThrow());
});
