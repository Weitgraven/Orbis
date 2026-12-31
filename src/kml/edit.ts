/**
 * Changes to a document. The XML is edited directly, so whatever Orbis does not understand
 * survives; the model is read again from it after every change.
 */
import type { Geometry, KmlDocument, Position, Rgba, Style } from './model';
import { parseKml, reread } from './parse';

const KML_NS = 'http://www.opengis.net/kml/2.2';

const FEATURE = ['name', 'visibility', 'open', 'author', 'link', 'address', 'AddressDetails', 'phoneNumber', 'Snippet', 'snippet', 'description', 'LookAt', 'Camera', 'TimeStamp', 'TimeSpan', 'styleUrl', 'Style', 'StyleMap', 'Region', 'Metadata', 'ExtendedData'];

/** Child order the KML schema asks for, per parent. Unlisted parents are features. */
const ORDER: Record<string, string[]> = {
  Style: ['IconStyle', 'LabelStyle', 'LineStyle', 'PolyStyle', 'BalloonStyle', 'ListStyle'],
  IconStyle: ['color', 'colorMode', 'scale', 'heading', 'Icon', 'hotSpot'],
  LabelStyle: ['color', 'colorMode', 'scale'],
  LineStyle: ['color', 'colorMode', 'width'],
  PolyStyle: ['color', 'colorMode', 'fill', 'outline'],
  Point: ['extrude', 'altitudeMode', 'coordinates'],
  LineString: ['extrude', 'tessellate', 'altitudeMode', 'coordinates'],
  LinearRing: ['extrude', 'tessellate', 'altitudeMode', 'coordinates'],
  Polygon: ['extrude', 'tessellate', 'altitudeMode', 'outerBoundaryIs', 'innerBoundaryIs'],
  LatLonBox: ['north', 'south', 'east', 'west', 'rotation'],
  GroundOverlay: [...FEATURE, 'color', 'drawOrder', 'Icon', 'altitude', 'altitudeMode', 'LatLonBox'],
};

const child = (element: Element, name: string) => Array.from(element.children).find((c) => c.localName === name);

const make = (like: Node, name: string) => {
  const doc = like.ownerDocument ?? (like as Document);
  return doc.createElementNS(doc.documentElement.namespaceURI, name);
};

/** The child with this name, created in its proper place when missing. */
function ensure(element: Element, name: string): Element {
  const existing = child(element, name);
  if (existing) return existing;
  const order = ORDER[element.localName] ?? FEATURE;
  const rank = order.indexOf(name);
  const before = rank < 0 ? undefined : Array.from(element.children).find((c) => {
    const other = order.indexOf(c.localName);
    return other < 0 || other > rank;
  });
  return element.insertBefore(make(element, name), before ?? null);
}

function setText(element: Element, name: string, value: string | number | undefined) {
  if (value === undefined || value === '') return child(element, name)?.remove();
  const target = ensure(element, name);
  const text = String(value);
  if (/[<&]/.test(text) && !text.includes(']]>')) target.replaceChildren(element.ownerDocument.createCDATASection(text));
  else target.textContent = text;
}

const hex = (n: number) => Math.round(Math.min(255, Math.max(0, n))).toString(16).padStart(2, '0');
/** KML writes colours as aabbggrr. */
export const kmlColor = ([r, g, b, a]: Rgba) => hex(a) + hex(b) + hex(g) + hex(r);

export interface Props {
  name?: string;
  description?: string;
  style?: Style;
  ground?: { north?: number; south?: number; east?: number; west?: number; rotation?: number; opacity?: number };
  visible?: boolean;
  open?: boolean;
}

/** Writes only what is given. */
export function setProps(element: Element, props: Props) {
  if (props.name !== undefined) setText(element, 'name', props.name);
  if (props.description !== undefined) setText(element, 'description', props.description);
  if (props.visible !== undefined) setText(element, 'visibility', props.visible ? undefined : 0);
  if (props.open !== undefined) setText(element, 'open', props.open ? 1 : undefined);
  if (props.style) setStyle(element, props.style);
  if (props.ground) {
    const { opacity, ...edges } = props.ground;
    if (Object.keys(edges).length) {
      const box = ensure(element, 'LatLonBox');
      for (const [key, value] of Object.entries(edges)) setText(box, key, value);
    }
    if (opacity !== undefined) setText(element, 'color', kmlColor([255, 255, 255, opacity * 255]));
  }
}

const flag = (value: boolean | undefined) => (value === undefined ? undefined : value ? 1 : 0);

function setStyle(element: Element, style: Style) {
  const inline = ensure(element, 'Style');
  const write = (part: string, values: Record<string, string | number | undefined>) => {
    const given = Object.entries(values).filter(([, v]) => v !== undefined);
    if (!given.length) return;
    const target = ensure(inline, part);
    for (const [name, value] of given) setText(target, name, value);
  };
  const { icon, label, line, poly } = style;
  if (icon) {
    write('IconStyle', { color: icon.color && kmlColor(icon.color), scale: icon.scale, heading: icon.heading });
    if (icon.href !== undefined) setText(ensure(ensure(inline, 'IconStyle'), 'Icon'), 'href', icon.href);
    if (icon.hotSpot) {
      const spot = ensure(ensure(inline, 'IconStyle'), 'hotSpot');
      for (const [name, value] of Object.entries(icon.hotSpot)) spot.setAttribute(name, String(value));
    }
  }
  if (label) write('LabelStyle', { color: label.color && kmlColor(label.color), scale: label.scale });
  if (line) write('LineStyle', { color: line.color && kmlColor(line.color), width: line.width });
  if (poly) write('PolyStyle', { color: poly.color && kmlColor(poly.color), fill: flag(poly.fill), outline: flag(poly.outline) });
}

const tuple = ([lon, lat, alt]: Position) => `${lon},${lat},${alt}`;

const closed = (ring: Position[]) => {
  const first = ring[0]!;
  const last = ring[ring.length - 1]!;
  return first.every((v, i) => v === last[i]) ? ring : [...ring, first];
};

const GEOMETRY = { point: 'Point', line: 'LineString', polygon: 'Polygon' } as const;

function writeGeometry(target: Element, geometry: Exclude<Geometry, { type: 'track' | 'multi' }>) {
  setText(target, 'extrude', geometry.extrude ? 1 : undefined);
  // gx:altitudeMode would win over ours.
  child(target, 'altitudeMode')?.remove();
  if (geometry.altitudeMode !== 'clampToGround') setText(target, 'altitudeMode', geometry.altitudeMode);
  const points = (element: Element, positions: Position[]) => {
    ensure(element, 'coordinates').textContent = positions.map(tuple).join(' ');
  };
  if (geometry.type === 'point') points(target, [geometry.position]);
  else if (geometry.type === 'line') {
    setText(target, 'tessellate', geometry.tessellate ? 1 : undefined);
    points(target, geometry.positions);
  } else {
    points(ensure(ensure(target, 'outerBoundaryIs'), 'LinearRing'), closed(geometry.outer));
    const inner = Array.from(target.children).filter((c) => c.localName === 'innerBoundaryIs');
    const rings = inner.flatMap((b) => Array.from(b.children).filter((c) => c.localName === 'LinearRing'));
    geometry.holes.forEach((hole, i) => {
      let ring = rings[i];
      if (!ring) ring = target.appendChild(make(target, 'innerBoundaryIs')).appendChild(make(target, 'LinearRing'));
      points(ring, closed(hole));
    });
    for (const gone of rings.slice(geometry.holes.length)) gone.remove();
    for (const boundary of inner) if (!boundary.children.length) boundary.remove();
  }
}

/** Replaces the shape of a placemark, keeping the element (and what we don't understand in it). */
export function setGeometry(placemark: Element, geometry: Geometry) {
  if (geometry.type === 'track' || geometry.type === 'multi') throw new Error('this kind of shape cannot be edited');
  const name = GEOMETRY[geometry.type];
  const current = child(placemark, name) ?? (geometry.type === 'line' ? child(placemark, 'LinearRing') : undefined);
  writeGeometry(current ?? placemark.appendChild(make(placemark, name)), geometry);
}

export function createDocument(name: string): KmlDocument {
  const doc = parseKml(`<?xml version="1.0" encoding="UTF-8"?><kml xmlns="${KML_NS}"><Document></Document></kml>`);
  setText(doc.root.source, 'name', name);
  reread(doc);
  return doc;
}

function named(doc: KmlDocument, type: string, name: string) {
  const element = make(doc.root.source, type);
  setText(element, 'name', name);
  return element;
}

export const createFolder = (doc: KmlDocument, name: string) => named(doc, 'Folder', name);

export function createPlacemark(doc: KmlDocument, name: string, geometry: Geometry) {
  const element = named(doc, 'Placemark', name);
  setGeometry(element, geometry);
  return element;
}

export function createOverlay(doc: KmlDocument, name: string, href: string, box: { north: number; south: number; east: number; west: number }) {
  const element = named(doc, 'GroundOverlay', name);
  setText(ensure(element, 'Icon'), 'href', href);
  setProps(element, { ground: box });
  return element;
}

export interface Change {
  apply(): void;
  revert(): void;
  doc: KmlDocument;
}

const change = (doc: KmlDocument, apply: () => void, revert: () => void): Change => ({
  doc,
  apply: () => {
    apply();
    reread(doc);
  },
  revert: () => {
    revert();
    reread(doc);
  },
});

/** Edits a copy of the element and swaps it in. */
export function replace(doc: KmlDocument, feature: { source: Element; id: string }, edit: (element: Element) => void): Change {
  const before = feature.source;
  const after = before.cloneNode(true) as Element;
  edit(after);
  doc.ids.set(after, feature.id);
  return change(doc, () => before.replaceWith(after), () => after.replaceWith(before));
}

export function insert(doc: KmlDocument, parent: Element, element: Element, before: Element | null = null): Change {
  return change(doc, () => parent.insertBefore(element, before), () => element.remove());
}

export function remove(doc: KmlDocument, element: Element): Change {
  const parent = element.parentNode!;
  const next = element.nextSibling;
  return change(doc, () => element.remove(), () => parent.insertBefore(element, next));
}

/** Several changes undone and redone as one. */
export const together = (changes: Change[]): Change => ({
  doc: changes[0]!.doc,
  apply: () => changes.forEach((c) => c.apply()),
  revert: () => [...changes].reverse().forEach((c) => c.revert()),
});

export class History {
  private readonly done: Change[] = [];
  private undone: Change[] = [];

  get canUndo() {
    return this.done.length > 0;
  }

  get canRedo() {
    return this.undone.length > 0;
  }

  run(next: Change) {
    next.apply();
    this.done.push(next);
    this.undone = [];
  }

  undo() {
    const last = this.done.pop();
    last?.revert();
    if (last) this.undone.push(last);
    return last;
  }

  redo() {
    const next = this.undone.pop();
    next?.apply();
    if (next) this.done.push(next);
    return next;
  }

  /** Forget changes to a document that was closed. */
  forget(doc: KmlDocument) {
    for (const list of [this.done, this.undone]) {
      for (let i = list.length - 1; i >= 0; i--) if (list[i]!.doc === doc) list.splice(i, 1);
    }
  }
}

/** A feature with everything it needs to live in another document. */
export interface Clip {
  element: Element;
  styles: Element[];
  files: Map<string, Uint8Array>;
}

const all = (element: Element, name: string) => [element, ...Array.from(element.getElementsByTagName('*'))].filter((e) => e.localName === name);
const byId = (doc: KmlDocument, id: string) =>
  Array.from(doc.xml.getElementsByTagName('*')).find((e) => (e.localName === 'Style' || e.localName === 'StyleMap') && e.getAttribute('id') === id);

export function extract(doc: KmlDocument, files: Map<string, Uint8Array>, element: Element): Clip {
  const styles = new Map<string, Element>();
  const follow = (from: Element) => {
    for (const url of all(from, 'styleUrl')) {
      const id = url.textContent!.trim().replace(/^#/, '');
      if (styles.has(id)) continue;
      const style = byId(doc, id);
      if (style && !element.contains(style)) {
        styles.set(id, style.cloneNode(true) as Element);
        follow(style);
      }
    }
  };
  follow(element);
  const clip: Clip = { element: element.cloneNode(true) as Element, styles: [...styles.values()], files: new Map() };
  for (const part of [clip.element, ...clip.styles]) {
    for (const href of all(part, 'href')) {
      const name = href.textContent!.trim();
      const bytes = files.get(name);
      if (bytes) clip.files.set(name, bytes);
    }
  }
  return clip;
}

const same = (a: Uint8Array, b: Uint8Array) => a.length === b.length && a.every((v, i) => v === b[i]);

function freeName(taken: (name: string) => boolean, name: string) {
  const dot = name.lastIndexOf('.');
  const [stem, end] = dot > name.lastIndexOf('/') ? [name.slice(0, dot), name.slice(dot)] : [name, ''];
  let n = 2;
  while (taken(`${stem}-${n}${end}`)) n++;
  return `${stem}-${n}${end}`;
}

/** Packed files are added to `files`; they stay there when the paste is undone. */
export function paste(doc: KmlDocument, files: Map<string, Uint8Array>, clip: Clip, parent: Element, before: Element | null = null): Change & { element: Element } {
  const element = doc.xml.importNode(clip.element, true);
  const styles = clip.styles.map((s) => doc.xml.importNode(s, true));
  const parts = [element, ...styles];

  for (const [name, bytes] of clip.files) {
    const held = files.get(name);
    if (held && !same(held, bytes)) {
      const renamed = freeName((n) => files.has(n), name);
      for (const href of parts.flatMap((p) => all(p, 'href'))) if (href.textContent!.trim() === name) href.textContent = renamed;
      files.set(renamed, bytes);
    } else files.set(name, bytes);
  }

  const added: Element[] = [];
  for (const style of styles) {
    const id = style.getAttribute('id')!;
    const held = byId(doc, id);
    if (held?.isEqualNode(style)) continue;
    if (held) {
      const renamed = freeName((n) => !!byId(doc, n) || styles.some((s) => s.getAttribute('id') === n), id);
      style.setAttribute('id', renamed);
      for (const url of parts.flatMap((p) => all(p, 'styleUrl'))) if (url.textContent!.trim() === `#${id}`) url.textContent = `#${renamed}`;
    }
    added.push(style);
  }

  // Shared styles belong at the top of the document, before its features.
  const top = doc.root.source;
  const firstFeature = Array.from(top.children).find((c) => ['Folder', 'Placemark', 'GroundOverlay', 'ScreenOverlay', 'NetworkLink', 'Document'].includes(c.localName)) ?? null;
  const steps = [...added.map((s) => insert(doc, top, s, firstFeature)), insert(doc, parent, element, before)];
  return { ...together(steps), element };
}

/** A standalone document holding just this clip. */
export function documentFrom(clip: Clip, name: string): { doc: KmlDocument; files: Map<string, Uint8Array> } {
  const doc = createDocument(name);
  const files = new Map<string, Uint8Array>();
  paste(doc, files, clip, doc.root.source).apply();
  return { doc, files };
}

