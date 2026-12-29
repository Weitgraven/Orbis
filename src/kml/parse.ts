import type { AltitudeMode, Feature, FeatureKind, Geometry, KmlDocument, Position, Rgba, Style, StyleMap, Vec2 } from './model';
import { resolveStyle } from './styles';

/** Direct children with this local name, whatever the namespace prefix. */
const all = (element: Element, name: string) => Array.from(element.children).filter((c) => c.localName === name);
const child = (element: Element | undefined, name: string) => (element ? all(element, name)[0] : undefined);
const text = (element: Element | undefined, name: string) => child(element, name)?.textContent?.trim() || undefined;
const number = (element: Element | undefined, name: string, fallback: number) => {
  const value = Number(text(element, name) ?? NaN);
  return Number.isFinite(value) ? value : fallback;
};
const flag = (element: Element | undefined, name: string, fallback: boolean) => {
  const value = text(element, name);
  return value === undefined ? fallback : value === '1' || value === 'true';
};

/** KML writes colours as aabbggrr. */
function color(value: string | undefined): Rgba | undefined {
  const hex = value?.replace('#', '');
  if (!hex || !/^[0-9a-f]{8}$/i.test(hex)) return undefined;
  const byte = (i: number) => parseInt(hex.slice(i, i + 2), 16);
  return [byte(6), byte(4), byte(2), byte(0)];
}

const asList = (p: Position | undefined) => (p ? [p] : []);

function position(parts: string[]): Position | undefined {
  const lon = Number(parts[0]);
  const lat = Number(parts[1]);
  const alt = Number(parts[2] ?? 0);
  if (parts.length < 2 || !Number.isFinite(lon) || !Number.isFinite(lat) || Math.abs(lat) > 90) return undefined;
  return [lon, lat, Number.isFinite(alt) ? alt : 0];
}

const coordinates = (element: Element | undefined): Position[] =>
  (text(element, 'coordinates') ?? '')
    .replace(/\s*,\s*/g, ',')
    .split(/\s+/)
    .flatMap((tuple) => asList(position(tuple.split(','))));

/** Drops undefined values, so that merging styles only overrides what a file really says. */
const defined = <T extends object>(value: T) =>
  Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined)) as T;

const optionalNumber = (element: Element, name: string) =>
  text(element, name) === undefined ? undefined : number(element, name, 1);
const optionalFlag = (element: Element, name: string) =>
  text(element, name) === undefined ? undefined : flag(element, name, true);

function readStyle(element: Element): Style {
  const style: Style = {};
  const icon = child(element, 'IconStyle');
  if (icon) style.icon = defined({ href: text(child(icon, 'Icon'), 'href'), scale: optionalNumber(icon, 'scale'), color: color(text(icon, 'color')), heading: optionalNumber(icon, 'heading'), hotSpot: child(icon, 'hotSpot') && vec2(icon, 'hotSpot', 0.5) });
  const label = child(element, 'LabelStyle');
  if (label) style.label = defined({ color: color(text(label, 'color')), scale: optionalNumber(label, 'scale') });
  const line = child(element, 'LineStyle');
  if (line) style.line = defined({ color: color(text(line, 'color')), width: optionalNumber(line, 'width') });
  const poly = child(element, 'PolyStyle');
  if (poly) style.poly = defined({ color: color(text(poly, 'color')), fill: optionalFlag(poly, 'fill'), outline: optionalFlag(poly, 'outline') });
  const balloon = child(element, 'BalloonStyle');
  if (balloon) style.balloon = defined({ text: text(balloon, 'text'), bgColor: color(text(balloon, 'bgColor')), textColor: color(text(balloon, 'textColor')) });
  const list = child(element, 'ListStyle');
  if (list) style.list = defined({ type: text(list, 'listItemType') });
  return style;
}

function readStyleMap(element: Element): StyleMap {
  const pair = all(element, 'Pair').find((p) => text(p, 'key') === 'normal');
  if (!pair) return {};
  const inline = child(pair, 'Style');
  return { normal: { styleUrl: text(pair, 'styleUrl'), style: inline && readStyle(inline) } };
}

const altitudeMode = (element: Element): AltitudeMode => {
  const value = text(element, 'altitudeMode');
  if (value === 'absolute' || value === 'relativeToGround') return value;
  // gx:altitudeMode adds sea floor modes; we have no sea floor, so they act like their ground ones.
  return value === 'relativeToSeaFloor' ? 'relativeToGround' : 'clampToGround';
};

function track(element: Element, warnings: Set<string>): Geometry {
  const times = all(element, 'when').map((e) => e.textContent?.trim() ?? '');
  const positions = all(element, 'coord').flatMap((e) => asList(position((e.textContent ?? '').trim().split(/\s+/))));
  if (child(element, 'Model')) warnings.add('Model');
  return { type: 'track', positions, times, altitudeMode: altitudeMode(element), extrude: flag(element, 'extrude', false) };
}

function readGeometry(element: Element, warnings: Set<string>, depth = 0): Geometry | undefined {
  const shape = () => ({ altitudeMode: altitudeMode(element), extrude: flag(element, 'extrude', false) });
  switch (element.localName) {
    case 'Point': {
      const [at] = coordinates(element);
      return at && { type: 'point', position: at, ...shape() };
    }
    case 'LineString':
    case 'LinearRing': {
      const positions = coordinates(element);
      return positions.length ? { type: 'line', positions, tessellate: flag(element, 'tessellate', false), ...shape() } : undefined;
    }
    case 'Polygon': {
      const ring = (boundary: Element) => coordinates(child(boundary, 'LinearRing'));
      const outer = child(element, 'outerBoundaryIs');
      const positions = outer ? ring(outer) : [];
      if (positions.length < 3) return undefined;
      // A file may put several rings in one innerBoundaryIs.
      const holes = all(element, 'innerBoundaryIs').flatMap((b) => all(b, 'LinearRing').map((r) => coordinates(r))).filter((h) => h.length >= 3);
      return { type: 'polygon', outer: positions, holes, ...shape() };
    }
    case 'MultiGeometry':
    case 'MultiTrack': {
      if (depth > 10) return undefined;
      const parts = Array.from(element.children).flatMap((c) => readGeometry(c, warnings, depth + 1) ?? []);
      return parts.length ? { type: 'multi', parts } : undefined;
    }
    case 'Track':
      return track(element, warnings);
    case 'Model':
      warnings.add('Model');
      return undefined;
    default:
      return undefined;
  }
}

function vec2(element: Element | undefined, name: string, fallback: number): Vec2 {
  const e = child(element, name);
  const read = (attribute: string) => {
    const value = Number(e?.getAttribute(attribute) ?? NaN);
    return Number.isFinite(value) ? value : fallback;
  };
  return { x: read('x'), y: read('y'), xunits: e?.getAttribute('xunits') ?? 'fraction', yunits: e?.getAttribute('yunits') ?? 'fraction' };
}

const KINDS: Record<string, FeatureKind> = {
  Document: 'document',
  Folder: 'folder',
  Placemark: 'placemark',
  GroundOverlay: 'groundOverlay',
  ScreenOverlay: 'screenOverlay',
  NetworkLink: 'networkLink',
  PhotoOverlay: 'unsupported',
  Tour: 'tour',
};

const GEOMETRIES = new Set(['Point', 'LineString', 'LinearRing', 'Polygon', 'MultiGeometry', 'Track', 'MultiTrack', 'Model']);

interface Context {
  doc: KmlDocument;
  next: (element: Element) => string;
}

function readRegion(element: Element) {
  const region = child(element, 'Region');
  const box = child(region, 'LatLonAltBox');
  if (!box) return undefined;
  const lod = child(region, 'Lod');
  return {
    north: number(box, 'north', 0),
    south: number(box, 'south', 0),
    east: number(box, 'east', 0),
    west: number(box, 'west', 0),
    minLodPixels: number(lod, 'minLodPixels', 0),
    maxLodPixels: number(lod, 'maxLodPixels', -1),
  };
}

function readExtendedData(element: Element): Feature['extendedData'] {
  const data = child(element, 'ExtendedData');
  if (!data) return [];
  const plain = all(data, 'Data').map((d) => ({
    name: d.getAttribute('name') ?? '',
    label: text(d, 'displayName') ?? d.getAttribute('name') ?? '',
    value: text(d, 'value') ?? '',
  }));
  const typed = all(data, 'SchemaData').flatMap((schema) =>
    [...all(schema, 'SimpleData'), ...all(schema, 'SimpleArrayData')].map((d) => ({
      name: d.getAttribute('name') ?? '',
      label: d.getAttribute('name') ?? '',
      value: d.textContent?.trim() ?? '',
    })),
  );
  return [...plain, ...typed];
}

function readFeature(element: Element, context: Context, parentVisible: boolean, depth: number): Feature {
  const { doc } = context;
  const kind = KINDS[element.localName]!;
  const feature: Feature = {
    id: context.next(element),
    kind,
    name: text(element, 'name') ?? '',
    description: text(element, 'description'),
    snippet: text(element, 'Snippet') ?? text(element, 'snippet'),
    visible: parentVisible && flag(element, 'visibility', true),
    open: flag(element, 'open', false),
    styleUrl: text(element, 'styleUrl'),
    region: readRegion(element),
    extendedData: readExtendedData(element),
    children: [],
    source: element,
  };

  const inline = child(element, 'Style');
  if (inline) feature.style = readStyle(inline);
  const inlineMap = child(element, 'StyleMap');
  const mapped = inlineMap && readStyleMap(inlineMap).normal;
  if (mapped) {
    feature.styleUrl ??= mapped.styleUrl;
    feature.style ??= mapped.style;
  }
  if (feature.styleUrl && !feature.styleUrl.startsWith('#')) doc.warnings.add('external styles');

  // In a Document, a Style with an id is a definition for others, not the Document's own.
  const defines = kind === 'document' && inline?.hasAttribute('id');
  if (resolveStyle(doc, defines ? { ...feature, style: undefined } : feature).list.type === 'checkHideChildren') feature.hideChildren = true;

  const stamp = child(element, 'TimeStamp');
  const span = child(element, 'TimeSpan');
  if (stamp) feature.time = defined({ when: text(stamp, 'when') });
  else if (span) feature.time = defined({ begin: text(span, 'begin'), end: text(span, 'end') });

  const look = child(element, 'LookAt');
  if (look) {
    feature.lookAt = {
      lon: number(look, 'longitude', 0),
      lat: number(look, 'latitude', 0),
      alt: number(look, 'altitude', 0),
      heading: number(look, 'heading', 0),
      tilt: number(look, 'tilt', 0),
      range: number(look, 'range', 1000),
    };
  }

  if (kind === 'unsupported') doc.warnings.add(element.localName);

  if (kind === 'placemark') {
    const geometry = Array.from(element.children).find((c) => GEOMETRIES.has(c.localName));
    feature.geometry = geometry && readGeometry(geometry, doc.warnings);
  }

  if (kind === 'groundOverlay') {
    const box = child(element, 'LatLonBox');
    if (!box) doc.warnings.add(child(element, 'LatLonQuad') ? 'gx:LatLonQuad' : 'GroundOverlay without LatLonBox');
    else {
      feature.ground = {
        href: text(child(element, 'Icon'), 'href') ?? '',
        north: number(box, 'north', 0),
        south: number(box, 'south', 0),
        east: number(box, 'east', 0),
        west: number(box, 'west', 0),
        rotation: number(box, 'rotation', 0),
        color: color(text(element, 'color')) ?? [255, 255, 255, 255],
        drawOrder: number(element, 'drawOrder', 0),
      };
    }
  }

  if (kind === 'screenOverlay') {
    feature.screen = {
      href: text(child(element, 'Icon'), 'href') ?? '',
      overlayXY: vec2(element, 'overlayXY', 0.5),
      screenXY: vec2(element, 'screenXY', 0.5),
      size: vec2(element, 'size', -1),
    };
  }

  if (kind === 'networkLink') {
    const link = child(element, 'Link') ?? child(element, 'Url');
    const href = text(link, 'href');
    if (href) {
      feature.link = defined({
        href,
        refreshMode: text(link, 'refreshMode') ?? 'onChange',
        refreshInterval: number(link, 'refreshInterval', 4),
        viewRefreshMode: text(link, 'viewRefreshMode') ?? 'never',
        viewRefreshTime: number(link, 'viewRefreshTime', 4),
        viewFormat: text(link, 'viewFormat'),
      });
    }
  }

  if (kind === 'document' || kind === 'folder') {
    if (depth > 100) throw new Error('folders nested too deeply');
    for (const c of Array.from(element.children)) {
      if (c.localName in KINDS) feature.children.push(readFeature(c, context, feature.visible, depth + 1));
    }
  }
  return feature;
}

/** Styles can be defined anywhere, so they are collected from the whole file. */
function collectStyles(doc: KmlDocument) {
  for (const element of Array.from(doc.xml.getElementsByTagName('*'))) {
    const id = element.getAttribute('id');
    if (!id) continue;
    if (element.localName === 'Style') doc.styles.set(id, readStyle(element));
    else if (element.localName === 'StyleMap') doc.styleMaps.set(id, readStyleMap(element));
  }
}

let documents = 0;

/** Reads the model again from the XML, after it was edited. */
export function reread(doc: KmlDocument) {
  doc.styles.clear();
  doc.styleMaps.clear();
  collectStyles(doc);
  const context: Context = {
    doc,
    next: (element) => {
      let id = doc.ids.get(element);
      if (!id) doc.ids.set(element, (id = doc.nextId()));
      return id;
    },
  };
  const top = doc.xml.documentElement;
  const features = top.localName === 'kml' ? Array.from(top.children).filter((c) => c.localName in KINDS) : [top];
  if (features.length === 1) {
    doc.root = readFeature(features[0]!, context, true, 0);
  } else {
    doc.root = { id: context.next(top), kind: 'document', name: '', visible: true, open: true, extendedData: [], source: top, children: [] };
    doc.root.children = features.map((f) => readFeature(f, context, true, 1));
  }
}

export function parseKml(source: string): KmlDocument {
  // A DOCTYPE is how XML entity attacks start, and KML never needs one.
  if (/<!DOCTYPE/i.test(source)) throw new Error('the file contains a DOCTYPE, which is not allowed');
  const xml = new DOMParser().parseFromString(source.replace(/^\s+/, ''), 'application/xml');
  if (xml.getElementsByTagName('parsererror').length) throw new Error('the file is not valid XML');
  const top = xml.documentElement;
  if (top.localName !== 'kml' && !(top.localName in KINDS)) throw new Error('this is not a KML file');

  const prefix = `d${++documents}`;
  let count = 0;
  const doc = {
    styles: new Map(),
    styleMaps: new Map(),
    warnings: new Set<string>(),
    xml,
    ids: new WeakMap(),
    nextId: () => `${prefix}-${++count}`,
  } as unknown as KmlDocument;
  reread(doc);
  return doc;
}

/** The document as KML text. Saved as UTF-8, whatever it was read from. */
export function serialize(doc: KmlDocument) {
  const body = new XMLSerializer().serializeToString(doc.xml).replace(/^<\?xml[^>]*\?>\s*/, '');
  return `<?xml version="1.0" encoding="UTF-8"?>\n${body}`;
}
