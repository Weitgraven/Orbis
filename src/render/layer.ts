import { inTime } from '../kml/time';
import {
  BillboardCollection,
  BoundingSphere,
  Cartesian2,
  Cartesian3,
  Color,
  ColorGeometryInstanceAttribute,
  DistanceDisplayCondition,
  GeometryInstance,
  GroundPolylineGeometry,
  GroundPolylinePrimitive,
  GroundPrimitive,
  HeightReference,
  HorizontalOrigin,
  ImageryLayer,
  LabelCollection,
  LabelStyle,
  Material,
  PerInstanceColorAppearance,
  PolygonGeometry,
  PolygonHierarchy,
  PolylineCollection,
  PolylineColorAppearance,
  Primitive,
  PrimitiveCollection,
  Rectangle,
  ShowGeometryInstanceAttribute,
  SingleTileImageryProvider,
  VerticalOrigin,
  WallGeometry,
  type CesiumWidget,
} from 'cesium';
import { seaLevelToEllipsoid } from '../geo/heights';
import { builtinIcon } from '../kml/icons';
import type { Feature, FullStyle, Geometry, KmlDocument, Position, Rgba, Vec2 } from '../kml/model';
import { regionActive } from '../kml/region';
import { resolveStyle } from '../kml/styles';
import { groundHeights } from '../sources/terrain';
import { fillGroups, type Fill } from './fillGroups';
import { rotatedBox } from './overlayBox';
import { splitPolygon } from './split';
import { pin } from './pin';

export interface Screen {
  id: string;
  url: string;
  screen: NonNullable<Feature['screen']>;
}

/** Turns a href from the file into something loadable, or undefined (missing, or not yet allowed). */
export type Resolve = (href: string) => Promise<string | undefined>;

const LABEL_LIMIT = 1000;
const NEAR_LABELS_METRES = 30_000;
const ICON_PIXELS = 32;
/** Within this distance icons and names are drawn over the terrain instead of sinking into it. */
const ON_TOP_METRES = 50_000;
/** Draped fills that reach further than this are cut up; see split.ts. */
const LARGE_DEGREES = 30;
/** Draped fills wider or taller than this are not drawn together with others. */
const ALONE_DEGREES = 10;

const color = (c: Rgba) => new Color(c[0] / 255, c[1] / 255, c[2] / 255, c[3] / 255);
const nextFrame = () => new Promise((resolve) => setTimeout(resolve));

interface Instance {
  geometry: GeometryInstance;
  owner: string;
}

interface Batch {
  primitive: Primitive | GroundPrimitive | GroundPolylinePrimitive;
  owners: [instanceId: string, featureId: string][];
}

function loadImage(url: string) {
  return new Promise<HTMLImageElement | undefined>((resolve) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => resolve(undefined);
    image.src = url;
  });
}

/** Everything one KML document draws on the globe. */
export class DocumentLayer {
  screens: Screen[] = [];
  private readonly features = new Map<string, Feature>();
  private readonly ancestors = new Map<string, Feature[]>();
  private readonly toggles = new Map<string, ((show: boolean) => void)[]>();
  private readonly shapes = new PrimitiveCollection();
  private batches: Batch[] = [];
  private pending = false;
  private readonly overlays: { layer: ImageryLayer; id: string }[] = [];
  private readonly lodHidden = new Set<string>();
  private destroyed = false;
  private readonly images = new Map<string, Promise<HTMLImageElement | undefined>>();
  private readonly stopListening: (() => void)[] = [];

  private readonly viewer: CesiumWidget;
  private readonly doc: KmlDocument;
  private readonly resolve: Resolve;
  /** False while the network link that brought this document in is switched off. */
  private readonly enabled: () => boolean;
  private readonly onLod: () => void;
  /** The moment chosen with the time slider. */
  private readonly moment: () => number | undefined;

  constructor(viewer: CesiumWidget, doc: KmlDocument, resolve: Resolve, enabled: () => boolean, onLod: () => void, moment: () => number | undefined = () => undefined) {
    this.viewer = viewer;
    this.doc = doc;
    this.resolve = resolve;
    this.enabled = enabled;
    this.onLod = onLod;
    this.moment = moment;
    const index = (feature: Feature, above: Feature[]) => {
      this.features.set(feature.id, feature);
      this.ancestors.set(feature.id, above);
      // Children of a network link belong to the document it loaded.
      if (feature.kind !== 'networkLink') for (const c of feature.children) index(c, [...above, feature]);
    };
    index(doc.root, []);
    viewer.scene.primitives.add(this.shapes);
    let last = 0;
    this.stopListening.push(
      viewer.scene.preRender.addEventListener(() => {
        if (this.pending) this.applyBatches();
        const now = performance.now();
        if (now - last > 250) {
          last = now;
          this.updateRegions();
        }
      }),
    );
  }

  has(id: string) {
    return this.features.has(id);
  }

  shown(id: string) {
    const feature = this.features.get(id);
    if (!feature || !this.enabled() || !feature.visible || this.lodHidden.has(id)) return false;
    const at = this.moment();
    const above = this.ancestors.get(id)!;
    // A folder's time holds for what is in it.
    return inTime(feature.time, at) && !above.some((a) => this.lodHidden.has(a.id) || !inTime(a.time, at));
  }

  async build() {
    const placemarks = [...this.features.values()].filter((f) => f.geometry);
    const ground = await this.sampleGround(placemarks);
    if (this.destroyed) return;

    const billboards = this.shapes.add(new BillboardCollection({ scene: this.viewer.scene })) as BillboardCollection;
    const labels = this.shapes.add(new LabelCollection({ scene: this.viewer.scene })) as LabelCollection;
    const lines = this.shapes.add(new PolylineCollection()) as PolylineCollection;
    const fills: Instance[] = [];
    const groundFills: (Instance & Fill)[] = [];
    const groundLines: Instance[] = [];
    const farLabels = placemarks.length > LABEL_LIMIT;
    let serial = 0;
    let slice = performance.now();

    const show = (id: string) => this.shown(id);
    const toggle = (id: string, fn: (show: boolean) => void) => {
      const list = this.toggles.get(id);
      if (list) list.push(fn);
      else this.toggles.set(id, [fn]);
    };
    const instance = (owner: string, geometry: ConstructorParameters<typeof GeometryInstance>[0]['geometry'], fill: Rgba) =>
      new GeometryInstance({
        id: `${owner}#${++serial}`,
        geometry,
        attributes: { color: ColorGeometryInstanceAttribute.fromColor(color(fill)), show: new ShowGeometryInstanceAttribute(show(owner)) },
      });

    for (const feature of placemarks) {
      const id = feature.id;
      const style = resolveStyle(this.doc, feature);
      // One material per line: the collection destroys each line's material with the line.
      const material = (c: Rgba) => Material.fromType('Color', { color: color(c) });
      const line = (positions: Cartesian3[], c: Rgba, width: number) => {
        if (positions.length < 2 || width <= 0) return;
        const added = lines.add({ positions, width, material: material(c), id, show: show(id) });
        toggle(id, (v) => (added.show = v));
      };
      const groundLine = (positions: Position[], c: Rgba, width: number) => {
        const points = positions.map(([lon, lat]) => Cartesian3.fromDegrees(lon, lat)).filter((p, i, a) => i === 0 || !p.equals(a[i - 1]));
        if (points.length < 2 || width <= 0) return;
        groundLines.push({ owner: id, geometry: instance(id, new GroundPolylineGeometry({ positions: points, width }), c) });
      };
      const wall = (positions: Position[], heights: number[], below: number[], fill: Rgba) => {
        if (positions.length < 2) return;
        const geometry = new WallGeometry({
          positions: positions.map(([lon, lat]) => Cartesian3.fromDegrees(lon, lat)),
          maximumHeights: heights,
          minimumHeights: below,
          vertexFormat: PerInstanceColorAppearance.FLAT_VERTEX_FORMAT,
        });
        fills.push({ owner: id, geometry: instance(id, geometry, fill) });
      };

      const draw = (geometry: Geometry) => {
        if (geometry.type === 'multi') return geometry.parts.forEach(draw);
        const mode = geometry.altitudeMode;
        const below = (positions: Position[]) => positions.map((p) => ground.get(key(p)) ?? 0);
        const heights = (positions: Position[]) =>
          positions.map((p) =>
            mode === 'absolute' ? seaLevelToEllipsoid(p[2], p[0], p[1]) : mode === 'relativeToGround' ? (ground.get(key(p)) ?? 0) + p[2] : (ground.get(key(p)) ?? 0),
          );
        const lifted = (positions: Position[]) => {
          const h = heights(positions);
          return positions.map((p, i) => Cartesian3.fromDegrees(p[0], p[1], h[i]));
        };
        const clamped = mode === 'clampToGround';

        if (geometry.type === 'point') {
          this.addPoint(billboards, labels, feature, style, geometry.position, heights([geometry.position])[0]!, clamped, farLabels, toggle);
          if (geometry.extrude && !clamped) {
            const [lon, lat] = geometry.position;
            line([Cartesian3.fromDegrees(lon, lat, below([geometry.position])[0]), lifted([geometry.position])[0]!], style.line.color, style.line.width);
          }
        } else if (geometry.type === 'line' || geometry.type === 'track') {
          const { positions } = geometry;
          if (clamped) groundLine(positions, style.line.color, style.line.width);
          else {
            line(lifted(positions), style.line.color, style.line.width);
            if (geometry.extrude && style.poly.fill) wall(positions, heights(positions), below(positions), style.poly.color);
          }
          if (geometry.type === 'track' && positions.length) {
            const last = positions[positions.length - 1]!;
            this.addPoint(billboards, labels, feature, style, last, heights([last])[0]!, clamped, farLabels, toggle);
          }
        } else {
          const rings = [geometry.outer, ...geometry.holes];
          const hierarchy = (toPoints: (ring: Position[]) => Cartesian3[]) =>
            new PolygonHierarchy(toPoints(geometry.outer), geometry.holes.map((h) => new PolygonHierarchy(toPoints(h))));
          if (style.poly.fill) {
            if (clamped) {
              const parts = splitPolygon(geometry.outer, geometry.holes, LARGE_DEGREES);
              const flat = (ring: Position[]) => new PolygonHierarchy(ring.map(([lon, lat]) => Cartesian3.fromDegrees(lon, lat)));
              for (const part of parts) {
                const shape = new PolygonGeometry({ polygonHierarchy: new PolygonHierarchy(flat(part.outer).positions, part.holes.map(flat)) });
                const lons = part.outer.map((p) => p[0]);
                const lats = part.outer.map((p) => p[1]);
                const rect = { west: least(lons), south: least(lats), east: most(lons), north: most(lats) };
                groundFills.push({ owner: id, geometry: instance(id, shape, style.poly.color), color: style.poly.color.join(), rect, alone: rect.east - rect.west > ALONE_DEGREES || rect.north - rect.south > ALONE_DEGREES });
              }
            } else {
              const shape = new PolygonGeometry({ polygonHierarchy: hierarchy(lifted), perPositionHeight: true, vertexFormat: PerInstanceColorAppearance.FLAT_VERTEX_FORMAT });
              fills.push({ owner: id, geometry: instance(id, shape, style.poly.color) });
            }
          }
          for (const ring of rings) {
            const closed = [...ring, ring[0]!];
            if (style.poly.outline) {
              if (clamped) groundLine(closed, style.line.color, style.line.width);
              else line(lifted(closed), style.line.color, style.line.width);
            }
            if (geometry.extrude && !clamped && style.poly.fill) wall(closed, heights(closed), below(closed), style.poly.color);
          }
        }
      };

      try {
        draw(feature.geometry!);
      } catch {
        this.doc.warnings.add(`shape "${feature.name}"`);
      }
      // Keep the window responsive on large files.
      if (performance.now() - slice > 12) {
        await nextFrame();
        if (this.destroyed) return;
        slice = performance.now();
      }
    }

    if (groundFills.length || groundLines.length) await GroundPrimitive.initializeTerrainHeights();
    if (this.destroyed) return;
    this.addBatches(fills, (geometryInstances) => new Primitive({ geometryInstances, appearance: new PerInstanceColorAppearance({ flat: true, closed: false }) }));
    for (const group of fillGroups(groundFills)) {
      this.addBatches(group, (geometryInstances) => new GroundPrimitive({ geometryInstances, appearance: new PerInstanceColorAppearance({ flat: true }) }));
    }
    this.addBatches(groundLines, (geometryInstances) => new GroundPolylinePrimitive({ geometryInstances, appearance: new PolylineColorAppearance() }));
    await this.addOverlays();
    this.refresh();
  }

  private async sampleGround(placemarks: Feature[]) {
    const needed = new Map<string, [number, number]>();
    const collect = (g: Geometry) => {
      if (g.type === 'multi') return g.parts.forEach(collect);
      // Shapes lying on the ground are draped by the renderer; points need nothing either.
      if (g.altitudeMode === 'absolute' && !g.extrude) return;
      if (g.altitudeMode === 'clampToGround') return;
      const positions = g.type === 'point' ? [g.position] : g.type === 'polygon' ? [g.outer, ...g.holes].flat() : g.positions;
      for (const p of positions) needed.set(key(p), [p[0], p[1]]);
    };
    for (const f of placemarks) collect(f.geometry!);
    const points = [...needed.values()];
    const heights = points.length ? await groundHeights(this.viewer.terrainProvider, points) : [];
    return new Map([...needed.keys()].map((k, i) => [k, heights[i]!]));
  }

  private addPoint(
    billboards: BillboardCollection,
    labels: LabelCollection,
    feature: Feature,
    style: FullStyle,
    at: Position,
    height: number,
    clamped: boolean,
    farLabels: boolean,
    toggle: (id: string, fn: (show: boolean) => void) => void,
  ) {
    const id = feature.id;
    const position = Cartesian3.fromDegrees(at[0], at[1], clamped ? 0 : height);
    const heightReference = clamped ? HeightReference.CLAMP_TO_GROUND : HeightReference.NONE;
    const size = ICON_PIXELS * style.icon.scale;
    const { href, color: tint, hotSpot, heading } = style.icon;

    if (size > 0) {
      const builtin = href ? builtinIcon(href) : undefined;
      const own = !href || builtin;
      const billboard = billboards.add({
        id,
        position,
        heightReference,
        // A chosen colour tints a white pin; without one it is yellow.
        image: pin(builtin ?? (tint.every((v) => v === 255) ? [255, 214, 10, 255] : [255, 255, 255, 255])),
        color: color(tint),
        width: size,
        height: size,
        show: this.shown(id),
        verticalOrigin: VerticalOrigin.BOTTOM,
        rotation: heading ? (-heading * Math.PI) / 180 : 0,
        disableDepthTestDistance: ON_TOP_METRES,
      });
      toggle(id, (v) => (billboard.show = v));
      if (!own) {
        void this.image(href!).then((image) => {
          if (!image || this.destroyed) return;
          billboard.image = image as unknown as string;
          billboard.width = size * Math.min(1, image.width / image.height);
          billboard.height = size * Math.min(1, image.height / image.width);
          billboard.verticalOrigin = VerticalOrigin.CENTER;
          billboard.pixelOffset = hotSpot ? hotSpotOffset(hotSpot, image, billboard.width, billboard.height) : new Cartesian2(0, 0);
        });
      }
    }

    if (feature.name && style.label.scale > 0) {
      const label = labels.add({
        id,
        position,
        heightReference,
        text: feature.name,
        show: this.shown(id),
        font: `${Math.round(13 * Math.min(style.label.scale, 4))}px system-ui, sans-serif`,
        fillColor: color(style.label.color),
        outlineColor: Color.BLACK,
        outlineWidth: 3,
        style: LabelStyle.FILL_AND_OUTLINE,
        horizontalOrigin: HorizontalOrigin.LEFT,
        verticalOrigin: VerticalOrigin.CENTER,
        pixelOffset: new Cartesian2(size / 2 + 2, -size / 2),
        disableDepthTestDistance: ON_TOP_METRES,
        distanceDisplayCondition: farLabels ? new DistanceDisplayCondition(0, NEAR_LABELS_METRES) : undefined,
      });
      toggle(id, (v) => (label.show = v));
    }
  }

  private image(href: string) {
    let image = this.images.get(href);
    if (!image) this.images.set(href, (image = this.resolve(href).then((url) => (url ? loadImage(url) : undefined))));
    return image;
  }

  private addBatches(instances: Instance[], create: (geometry: GeometryInstance[]) => Batch['primitive']) {
    for (let from = 0; from < instances.length; from += 2000) {
      const part = instances.slice(from, from + 2000);
      const primitive = create(part.map((i) => i.geometry));
      this.shapes.add(primitive);
      this.batches.push({ primitive, owners: part.map((i) => [i.geometry.id as string, i.owner]) });
    }
  }

  private async addOverlays() {
    const grounds = [...this.features.values()].filter((f) => f.ground).sort((a, b) => a.ground!.drawOrder - b.ground!.drawOrder);
    for (const feature of grounds) {
      const overlay = feature.ground!;
      const image = await this.image(overlay.href);
      if (this.destroyed) return;
      if (!image) continue;
      const box = rotatedBox(overlay, overlay.rotation);
      const provider = await SingleTileImageryProvider.fromUrl(draped(image, overlay, box), {
        rectangle: Rectangle.fromDegrees(box.west, box.south, box.east, box.north),
      });
      if (this.destroyed) return;
      const layer = new ImageryLayer(provider, { alpha: overlay.color[3] / 255, show: this.shown(feature.id) });
      this.viewer.imageryLayers.add(layer);
      this.overlays.push({ layer, id: feature.id });
    }
    for (const feature of this.features.values()) {
      if (!feature.screen) continue;
      const url = await this.resolve(feature.screen.href);
      if (url) this.screens.push({ id: feature.id, url, screen: feature.screen });
    }
  }

  /** Applies the visibility of the model to what is drawn. */
  refresh() {
    for (const [id, toggles] of this.toggles) {
      const show = this.shown(id);
      for (const toggle of toggles) toggle(show);
    }
    for (const { layer, id } of this.overlays) layer.show = this.shown(id);
    this.applyBatches();
  }

  private applyBatches() {
    this.pending = false;
    for (const { primitive, owners } of this.batches) {
      if (!primitive.ready) {
        this.pending = true;
        continue;
      }
      for (const [instanceId, featureId] of owners) {
        const attributes = primitive.getGeometryInstanceAttributes(instanceId);
        if (attributes) attributes.show = ShowGeometryInstanceAttribute.toValue(this.shown(featureId), attributes.show);
      }
    }
  }

  /** Level of detail: show a region only while it has the right size on screen. */
  private updateRegions() {
    let changed = false;
    for (const feature of this.features.values()) {
      const region = feature.region;
      if (!region) continue;
      const active = regionActive(region, screenPixels(this.viewer, region));
      if (active === this.lodHidden.has(feature.id)) {
        if (active) this.lodHidden.delete(feature.id);
        else this.lodHidden.add(feature.id);
        changed = true;
      }
    }
    if (changed) this.onLod();
  }

  destroy() {
    this.destroyed = true;
    for (const stop of this.stopListening) stop();
    if (this.viewer.isDestroyed()) return;
    this.viewer.scene.primitives.remove(this.shapes);
    for (const { layer } of this.overlays) this.viewer.imageryLayers.remove(layer);
  }
}

// Not Math.min(...values): a long ring would overflow the call stack.
const least = (values: number[]) => values.reduce((a, b) => Math.min(a, b));
const most = (values: number[]) => values.reduce((a, b) => Math.max(a, b));

const key = (p: Position) => `${p[0]},${p[1]}`;

function screenPixels(viewer: CesiumWidget, region: NonNullable<Feature['region']>) {
  const lat = (region.north + region.south) / 2;
  const width = (region.east - region.west) * 111_320 * Math.cos((lat * Math.PI) / 180);
  const height = (region.north - region.south) * 111_320;
  const centre = Cartesian3.fromDegrees((region.east + region.west) / 2, lat);
  const sphere = new BoundingSphere(centre, Math.hypot(width, height) / 2);
  const { camera, scene } = viewer;
  const volume = camera.frustum.computeCullingVolume(camera.position, camera.direction, camera.up);
  if (volume.computeVisibility(sphere) === -1) return 0;
  const distance = Math.max(1, Cartesian3.distance(camera.position, centre) - sphere.radius);
  const perMetre = scene.canvas.clientHeight / (2 * distance * Math.tan(((camera.frustum as unknown as { fovy: number }).fovy || 1) / 2));
  return Math.sqrt(Math.max(0, width * height)) * perMetre;
}

/** Offset so that the hot spot of the icon (counted from its bottom left) sits on the position. */
function hotSpotOffset(spot: Vec2, image: HTMLImageElement, width: number, height: number) {
  const fraction = (value: number, unit: string, size: number) =>
    unit === 'fraction' ? value : unit === 'insetPixels' ? 1 - value / size : value / size;
  const x = fraction(spot.x, spot.xunits, image.width);
  const y = fraction(spot.y, spot.yunits, image.height);
  return new Cartesian2((0.5 - x) * width, (y - 0.5) * height);
}

/** The overlay image, tinted and turned into its north-up box. */
function draped(image: HTMLImageElement, overlay: NonNullable<Feature['ground']>, box: { north: number; south: number; east: number; west: number }) {
  const squeeze = Math.cos((((overlay.north + overlay.south) / 2) * Math.PI) / 180);
  const width = (overlay.east - overlay.west) * squeeze;
  const height = overlay.north - overlay.south;
  const boxWidth = (box.east - box.west) * squeeze;
  const boxHeight = box.north - box.south;
  const perDegree = Math.min(4096 / Math.max(boxWidth, boxHeight), Math.max(image.width / width, image.height / height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(boxWidth * perDegree));
  canvas.height = Math.max(1, Math.round(boxHeight * perDegree));
  const g = canvas.getContext('2d')!;
  g.translate(canvas.width / 2, canvas.height / 2);
  g.rotate((-overlay.rotation * Math.PI) / 180);
  g.drawImage(image, (-width * perDegree) / 2, (-height * perDegree) / 2, width * perDegree, height * perDegree);
  return canvas.toDataURL();
}
