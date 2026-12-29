/**
 * Orbis' own document model. Every feature keeps the XML element it came from, so saving (phase 3)
 * can write unknown elements back unchanged.
 */
export type AltitudeMode = 'clampToGround' | 'relativeToGround' | 'absolute';
export type Position = [lon: number, lat: number, alt: number];
export type Rgba = [r: number, g: number, b: number, a: number];

interface Shape {
  altitudeMode: AltitudeMode;
  extrude: boolean;
}

export type Geometry =
  | (Shape & { type: 'point'; position: Position })
  | (Shape & { type: 'line'; positions: Position[]; tessellate: boolean })
  | (Shape & { type: 'polygon'; outer: Position[]; holes: Position[][] })
  | (Shape & { type: 'track'; positions: Position[]; times: string[] })
  | { type: 'multi'; parts: Geometry[] };

export interface Style {
  icon?: { href?: string; scale?: number; color?: Rgba; heading?: number; hotSpot?: Vec2 };
  label?: { color?: Rgba; scale?: number };
  line?: { color?: Rgba; width?: number };
  poly?: { color?: Rgba; fill?: boolean; outline?: boolean };
  balloon?: { text?: string; bgColor?: Rgba; textColor?: Rgba };
  list?: { type?: string };
}

export interface FullStyle {
  icon: { href?: string; scale: number; color: Rgba; heading?: number; hotSpot?: Vec2 };
  label: { color: Rgba; scale: number };
  line: { color: Rgba; width: number };
  poly: { color: Rgba; fill: boolean; outline: boolean };
  balloon: { text?: string; bgColor?: Rgba; textColor?: Rgba };
  list: { type?: string };
}

export interface Vec2 {
  x: number;
  y: number;
  xunits: string;
  yunits: string;
}

export interface Region {
  north: number;
  south: number;
  east: number;
  west: number;
  minLodPixels: number;
  maxLodPixels: number;
}

export interface Link {
  href: string;
  refreshMode: string;
  refreshInterval: number;
  viewRefreshMode: string;
  viewRefreshTime: number;
  viewFormat?: string;
}

export type FeatureKind =
  | 'document'
  | 'folder'
  | 'placemark'
  | 'groundOverlay'
  | 'screenOverlay'
  | 'networkLink'
  | 'tour'
  | 'unsupported';

export interface Feature {
  id: string;
  kind: FeatureKind;
  name: string;
  description?: string;
  snippet?: string;
  visible: boolean;
  open: boolean;
  /** ListStyle checkHideChildren: the list shows this as one item. */
  hideChildren?: boolean;
  styleUrl?: string;
  style?: Style;
  /** Inline StyleMap: its normal style. */
  region?: Region;
  time?: { when?: string; begin?: string; end?: string };
  extendedData: { name: string; label: string; value: string }[];
  lookAt?: { lon: number; lat: number; alt: number; heading: number; tilt: number; range: number };
  geometry?: Geometry;
  ground?: { href: string; north: number; south: number; east: number; west: number; rotation: number; color: Rgba; drawOrder: number };
  screen?: { href: string; overlayXY: Vec2; screenXY: Vec2; size: Vec2 };
  link?: Link;
  children: Feature[];
  source: Element;
}

export interface StyleMap {
  normal?: { styleUrl?: string; style?: Style };
}

export interface KmlDocument {
  root: Feature;
  styles: Map<string, Style>;
  styleMaps: Map<string, StyleMap>;
  /** Names of things in the file that are kept but not shown. */
  warnings: Set<string>;
  xml: Document;
  /** Ids stay with their element, also when the tree is read again. */
  ids: WeakMap<Element, string>;
  nextId(): string;
}
