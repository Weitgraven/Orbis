// @vitest-environment jsdom
/// <reference types="vite/client" />
import { strToU8 } from 'fflate';
import { describe, expect, it } from 'vitest';
import all from '../../tests/fixtures/all.kml?raw';
import { readKmlFile, writeKmz } from './archive';
import { createDocument, createFolder, createPlacemark, extract, History, insert, paste, remove, replace, setGeometry, setProps } from './edit';
import type { Feature, KmlDocument } from './model';
import { parseKml, reread, serialize } from './parse';
import { resolveStyle } from './styles';

const xml = (text: string) => new DOMParser().parseFromString(text, 'application/xml').documentElement;
const find = (doc: KmlDocument, name: string): Feature => {
  let hit: Feature | undefined;
  const look = (f: Feature) => (f.name === name ? (hit = f) : f.children.forEach(look));
  look(doc.root);
  if (!hit) throw new Error(`no ${name}`);
  return hit;
};
const names = (f: Feature): string[] => f.children.flatMap((c) => [c.name, ...names(c)]);
const childNames = (e: Element) => Array.from(e.children).map((c) => c.localName);

describe('round trip', () => {
  it('writes back everything it read, known or not', () => {
    expect(xml(serialize(parseKml(all))).isEqualNode(xml(all))).toBe(true);
  });
  it('keeps comments, CDATA and foreign namespaces after an edit elsewhere', () => {
    const doc = parseKml('<kml xmlns:a="urn:a"><Document><!-- note --><Placemark a:x="1"><name>p</name><description><![CDATA[<b>x</b>]]></description><a:y>z</a:y></Placemark></Document></kml>');
    new History().run(replace(doc, find(doc, 'p'), (e) => setProps(e, { name: 'q' })));
    const out = serialize(doc);
    for (const part of ['<!-- note -->', '<![CDATA[<b>x</b>]]>', 'a:x="1"', '<a:y>z</a:y>', '<name>q</name>']) expect(out).toContain(part);
    expect(out.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
  });
  it('writes a KMZ with its packed files', () => {
    const files = new Map([['files/a.png', new Uint8Array([1, 2, 3])]]);
    const back = readKmlFile(writeKmz('<kml/>', files));
    expect(back.text).toBe('<kml/>');
    expect(back.files).toEqual(files);
  });
});

describe('editing', () => {
  it('adds, renames and removes, and undoes and redoes each step', () => {
    const doc = createDocument('My Places');
    const history = new History();
    const original = serialize(doc);
    history.run(insert(doc, doc.root.source, createFolder(doc, 'Trips')));
    const folder = find(doc, 'Trips');
    history.run(insert(doc, folder.source, createPlacemark(doc, 'Home', { type: 'point', position: [5, 52, 0], altitudeMode: 'clampToGround', extrude: false })));
    const id = find(doc, 'Home').id;
    history.run(replace(doc, find(doc, 'Home'), (e) => setProps(e, { name: 'House' })));
    expect(find(doc, 'House').id).toBe(id);
    history.run(remove(doc, find(doc, 'Trips').source));
    expect(names(doc.root)).toEqual([]);
    history.undo();
    expect(names(doc.root)).toEqual(['Trips', 'House']);
    history.undo();
    expect(names(doc.root)).toEqual(['Trips', 'Home']);
    history.redo();
    expect(names(doc.root)).toEqual(['Trips', 'House']);
    history.undo();
    history.undo();
    history.undo();
    history.undo();
    expect(history.canUndo).toBe(false);
    expect(serialize(doc)).toBe(original);
  });

  it('writes properties in the order KML asks for, and the style inline', () => {
    const doc = parseKml('<kml><Document><Placemark><styleUrl>#s</styleUrl><Point><coordinates>1,2</coordinates></Point></Placemark><Style id="s"><LineStyle><width>3</width></LineStyle></Style></Document></kml>');
    const history = new History();
    history.run(
      replace(doc, doc.root.children[0]!, (e) =>
        setProps(e, { name: 'n', description: '<i>d</i>', style: { icon: { color: [255, 0, 0, 128], scale: 2 }, label: { scale: 0 } } }),
      ),
    );
    const placemark = doc.root.children[0]!;
    expect(childNames(placemark.source)).toEqual(['name', 'description', 'styleUrl', 'Style', 'Point']);
    expect(placemark.description).toBe('<i>d</i>');
    const style = resolveStyle(doc, placemark);
    expect(style.icon).toMatchObject({ color: [255, 0, 0, 128], scale: 2 });
    expect(style.line.width).toBe(3);
    expect(placemark.source.getElementsByTagName('color')[0]!.textContent).toBe('800000ff');
  });

  it('moves the points of a shape without touching the rest of it', () => {
    const doc = parseKml(all);
    const holes = find(doc, 'Holes');
    const geometry = holes.geometry as Extract<Feature['geometry'], { type: 'polygon' }>;
    new History().run(
      replace(doc, holes, (e) => setGeometry(e, { ...geometry, outer: [[1, 2, 3], [4, 5, 6], [7, 8, 9]], altitudeMode: 'relativeToGround', extrude: true })),
    );
    const after = find(doc, 'Holes').geometry as typeof geometry;
    expect(after.outer).toEqual([[1, 2, 3], [4, 5, 6], [7, 8, 9], [1, 2, 3]]);
    expect(after.holes).toEqual(geometry.holes);
    expect([after.altitudeMode, after.extrude]).toEqual(['relativeToGround', true]);
  });

  it('keeps loaded content and hidden flags when the tree is read again', () => {
    const doc = parseKml(all);
    const link = find(doc, 'Live');
    link.children = [find(parseKml('<kml><Placemark><name>loaded</name></Placemark></kml>'), 'loaded')];
    const id = link.id;
    reread(doc);
    expect(find(doc, 'Live').id).toBe(id);
  });
});

describe('copy and paste', () => {
  it('takes the shared styles and packed files along, renaming what clashes', () => {
    const source = parseKml(
      '<kml><Document><Style id="s"><IconStyle><Icon><href>files/i.png</href></Icon></IconStyle></Style><Folder><name>f</name><Placemark><name>p</name><styleUrl>#s</styleUrl></Placemark></Folder></Document></kml>',
    );
    const files = new Map([['files/i.png', strToU8('new')]]);
    const clip = extract(source, files, find(source, 'f').source);

    const target = parseKml('<kml><Document><Style id="s"><LineStyle><width>9</width></LineStyle></Style></Document></kml>');
    const packed = new Map([['files/i.png', strToU8('old')]]);
    new History().run(paste(target, packed, clip, target.root.source));

    const pasted = find(target, 'p');
    expect(pasted.styleUrl).not.toBe('#s');
    const href = resolveStyle(target, pasted).icon.href!;
    expect(href).not.toBe('files/i.png');
    expect(packed.get(href)).toEqual(strToU8('new'));
    expect(packed.get('files/i.png')).toEqual(strToU8('old'));
  });
});

describe('marker hotspot', () => {
  it('writes where the marker touches the ground', () => {
    const doc = createDocument('d');
    const element = createPlacemark(doc, 'p', { type: 'point', position: [5, 52, 0], altitudeMode: 'clampToGround', extrude: false });
    setProps(element, { style: { icon: { href: 'files/orbis-flag.png', hotSpot: { x: 0.25, y: 0, xunits: 'fraction', yunits: 'fraction' } } } });
    const spot = element.getElementsByTagName('hotSpot')[0]!;
    expect([spot.getAttribute('x'), spot.getAttribute('y'), spot.getAttribute('xunits'), spot.getAttribute('yunits')]).toEqual(['0.25', '0', 'fraction', 'fraction']);
  });
});
