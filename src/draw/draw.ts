import {
  Cartesian2,
  Cartesian3,
  Cartographic,
  Color,
  HeightReference,
  Material,
  Math as CesiumMath,
  PointPrimitiveCollection,
  PolylineCollection,
  ScreenSpaceEventHandler,
  ScreenSpaceEventType,
  BillboardCollection,
  VerticalOrigin,
  type CesiumWidget,
} from 'cesium';
import { along, type LonLat } from '../geo/measure';
import type { Position } from '../kml/model';
import { pin } from '../render/pin';
import { addPoint, finishRuler, newRuler, outline, removeLastPoint, shownPoints, type Ruler, type RulerTool, type Via } from './ruler';
import { handles, insertVertex, moveVertex, overlayCorner, removeVertex, resizeOverlay, rings, type Editable, type Handle } from './shape';

/** After this long a drag no longer makes the camera glide. */
const GLIDE_MS = 5000;

export interface Box {
  north: number;
  south: number;
  east: number;
  west: number;
}

type Mode =
  | { kind: 'new'; type: 'point' | 'line' | 'polygon'; points: [number, number][]; done: (points: [number, number][]) => void }
  | { kind: 'measure'; ruler: Ruler; changed: (ruler: Ruler, pointer?: LonLat) => void }
  | { kind: 'shape'; geometry: Editable }
  | { kind: 'overlay'; box: Box; rotation: number };

/** Drawing new shapes and dragging the points of existing ones. */
export class Draw {
  private mode?: Mode;
  private readonly input: ScreenSpaceEventHandler;
  private readonly points: PointPrimitiveCollection;
  private readonly lines: PolylineCollection;
  private readonly markers: BillboardCollection;
  /** The spot pointed at in an elevation profile; stays when drawing stops. */
  private readonly spot: PointPrimitiveCollection;
  private pointer?: [number, number];
  private dragging?: Handle | 'centre' | 'corner';
  private inertia?: [number, number];
  private draggedAt = -Infinity;
  private glide?: ReturnType<typeof setTimeout>;
  private readonly viewer: CesiumWidget;

  constructor(viewer: CesiumWidget) {
    this.viewer = viewer;
    this.lines = viewer.scene.primitives.add(new PolylineCollection()) as PolylineCollection;
    this.points = viewer.scene.primitives.add(new PointPrimitiveCollection()) as PointPrimitiveCollection;
    this.markers = viewer.scene.primitives.add(new BillboardCollection({ scene: viewer.scene })) as BillboardCollection;
    this.spot = viewer.scene.primitives.add(new PointPrimitiveCollection()) as PointPrimitiveCollection;
    this.input = new ScreenSpaceEventHandler(viewer.canvas);
    this.input.setInputAction((e: { position: Cartesian2 }) => this.press(e.position), ScreenSpaceEventType.LEFT_DOWN);
    this.input.setInputAction(() => this.release(), ScreenSpaceEventType.LEFT_UP);
    this.input.setInputAction((e: { position: Cartesian2 }) => this.click(e.position), ScreenSpaceEventType.LEFT_CLICK);
    this.input.setInputAction(() => this.finish(), ScreenSpaceEventType.LEFT_DOUBLE_CLICK);
    this.input.setInputAction((e: { position: Cartesian2 }) => this.secondary(e.position), ScreenSpaceEventType.RIGHT_CLICK);
    this.input.setInputAction((e: { endPosition: Cartesian2 }) => this.move(e.endPosition), ScreenSpaceEventType.MOUSE_MOVE);
  }

  get active() {
    return !!this.mode;
  }

  /** Click places a point; lines and areas end with a double click or Enter. */
  start(type: 'point' | 'line' | 'polygon', done: (points: [number, number][]) => void) {
    this.mode = { kind: 'new', type, points: [], done };
    this.render();
  }

  /** The ruler: nothing is stored, `changed` follows every point and the pointer. */
  measure(tool: RulerTool, changed: (ruler: Ruler, pointer?: LonLat) => void) {
    this.pointer = undefined;
    this.mode = { kind: 'measure', ruler: newRuler(tool), changed };
    this.render();
    changed(this.mode.ruler);
  }

  mark(at?: LonLat) {
    this.spot.removeAll();
    if (!at) return;
    const c = Cartographic.fromDegrees(...at);
    const position = Cartesian3.fromRadians(c.longitude, c.latitude, (this.viewer.scene.globe.getHeight(c) ?? 0) + 2);
    this.spot.add({ position, pixelSize: 11, color: Color.ORANGE, outlineColor: Color.WHITE, outlineWidth: 2, disableDepthTestDistance: Number.POSITIVE_INFINITY });
  }

  /** A stop of a route that was searched for instead of clicked. */
  addStop(at: LonLat) {
    if (this.mode?.kind === 'measure' && this.mode.ruler.tool === 'route') this.measured(addPoint({ ...this.mode.ruler, done: false }, at));
  }

  /** The router's answer for these points; too late when they have changed meanwhile. */
  showRoute(points: LonLat[], via: Via) {
    if (this.mode?.kind === 'measure' && this.mode.ruler.points === points) this.measured({ ...this.mode.ruler, via });
  }

  private measured(ruler: Ruler) {
    if (this.mode?.kind !== 'measure') return;
    this.mode.ruler = ruler;
    this.render();
    this.mode.changed(ruler, this.pointer);
  }

  /** Without this the globe keeps gliding after a quick drag of a point. In Cesium, 1 (not 0) turns it off. */
  private stopGliding() {
    clearTimeout(this.glide);
    const controller = this.viewer.scene.screenSpaceCameraController;
    this.inertia ??= [controller.inertiaSpin, controller.inertiaTranslate];
    controller.inertiaSpin = controller.inertiaTranslate = 1;
  }

  editShape(geometry: Editable) {
    this.stopGliding();
    this.mode = { kind: 'shape', geometry };
    this.render();
  }

  editOverlay(box: Box, rotation: number) {
    this.stopGliding();
    this.mode = { kind: 'overlay', box, rotation };
    this.render();
  }

  /** What dragging has made of it so far. */
  get result(): { geometry?: Editable; box?: Box } {
    if (this.mode?.kind === 'shape') return { geometry: this.mode.geometry };
    if (this.mode?.kind === 'overlay') return { box: this.mode.box };
    return {};
  }

  stop() {
    this.mode = undefined;
    this.dragging = undefined;
    const controller = this.viewer.scene.screenSpaceCameraController;
    controller.enableInputs = true;
    this.resumeGliding();
    this.render();
  }

  /**
   * Cesium glides on from the moment the button was let go, also when it was told not to back then.
   * So gliding only comes back once the last drag is too long ago to move anything.
   */
  private resumeGliding() {
    clearTimeout(this.glide);
    if (!this.inertia) return;
    const wait = this.draggedAt + GLIDE_MS - Date.now();
    if (wait > 0) {
      this.glide = setTimeout(() => this.resumeGliding(), wait);
      return;
    }
    const controller = this.viewer.scene.screenSpaceCameraController;
    [controller.inertiaSpin, controller.inertiaTranslate] = this.inertia;
    this.inertia = undefined;
  }

  finish() {
    const mode = this.mode;
    if (mode?.kind === 'measure') return this.measured(finishRuler(mode.ruler));
    if (mode?.kind !== 'new' || mode.type === 'point') return;
    // A double click also arrives as two clicks on the same spot.
    const points = mode.points.filter((p, i, all) => i === 0 || Math.hypot(p[0] - all[i - 1]![0], p[1] - all[i - 1]![1]) > 1e-7);
    if (points.length < (mode.type === 'line' ? 2 : 3)) return;
    this.stop();
    mode.done(points);
  }

  removeLast() {
    if (this.mode?.kind === 'measure') return this.measured(removeLastPoint(this.mode.ruler));
    if (this.mode?.kind !== 'new') return;
    this.mode.points.pop();
    this.render();
  }

  private ground(screen: Cartesian2): [number, number] | undefined {
    const ray = this.viewer.camera.getPickRay(screen);
    const hit = ray && this.viewer.scene.globe.pick(ray, this.viewer.scene);
    if (!hit) return undefined;
    const c = Cartographic.fromCartesian(hit);
    return [CesiumMath.toDegrees(c.longitude), CesiumMath.toDegrees(c.latitude)];
  }

  private picked(screen: Cartesian2): Handle | 'centre' | 'corner' | undefined {
    const id: unknown = (this.viewer.scene.pick(screen, 12, 12) as { id?: { draw?: Handle | 'centre' | 'corner' } } | undefined)?.id;
    return (id as { draw?: Handle | 'centre' | 'corner' } | undefined)?.draw;
  }

  private press(screen: Cartesian2) {
    if (!this.mode || this.mode.kind === 'new' || this.mode.kind === 'measure') return;
    let handle = this.picked(screen);
    if (!handle) return;
    if (typeof handle === 'object' && handle.kind === 'middle' && this.mode.kind === 'shape') {
      this.mode.geometry = insertVertex(this.mode.geometry, handle.ring, handle.index);
      handle = { ...handle, kind: 'vertex' };
    }
    this.dragging = handle;
    this.viewer.scene.screenSpaceCameraController.enableInputs = false;
    this.render();
  }

  private release() {
    if (!this.dragging) return;
    this.dragging = undefined;
    this.draggedAt = Date.now();
    // The camera reads the mouse once per frame. The last movement and this release can fall in
    // the same frame, so hand the camera back only after that frame has passed.
    const stop = this.viewer.scene.postRender.addEventListener(() => {
      stop();
      if (!this.dragging) this.viewer.scene.screenSpaceCameraController.enableInputs = true;
    });
  }

  private move(screen: Cartesian2) {
    const at = this.mode && this.ground(screen);
    if (!at) return;
    this.pointer = at;
    const mode = this.mode!;
    const held = this.dragging;
    if (held && mode.kind === 'shape' && typeof held === 'object') mode.geometry = moveVertex(mode.geometry, held.ring, held.index, ...at);
    else if (held && mode.kind === 'overlay') {
      const { box } = mode;
      if (held === 'corner') mode.box = resizeOverlay(box, mode.rotation, at);
      else {
        const dLon = at[0] - (box.east + box.west) / 2;
        const dLat = at[1] - (box.north + box.south) / 2;
        mode.box = { north: box.north + dLat, south: box.south + dLat, east: box.east + dLon, west: box.west + dLon };
      }
    }
    if (held || mode.kind === 'new') this.render();
    if (mode.kind === 'measure' && !mode.ruler.done && mode.ruler.points.length) this.measured(mode.ruler);
  }

  private click(screen: Cartesian2) {
    const mode = this.mode;
    if (mode?.kind === 'measure') {
      const spot = this.ground(screen);
      if (spot) this.measured(addPoint(mode.ruler, spot));
      return;
    }
    const at = mode?.kind === 'new' && this.ground(screen);
    if (mode?.kind !== 'new' || !at) return;
    mode.points.push(at);
    if (mode.type === 'point') {
      this.stop();
      mode.done([at]);
    } else this.render();
  }

  private secondary(screen: Cartesian2) {
    if (this.mode?.kind === 'new' || this.mode?.kind === 'measure') return this.removeLast();
    const handle = this.mode && this.picked(screen);
    if (this.mode?.kind === 'shape' && typeof handle === 'object' && handle.kind === 'vertex') {
      this.mode.geometry = removeVertex(this.mode.geometry, handle.ring, handle.index);
      this.render();
    }
  }

  private render() {
    this.points.removeAll();
    this.lines.removeAll();
    this.markers.removeAll();
    const mode = this.mode;
    this.viewer.canvas.style.cursor = mode?.kind === 'new' || mode?.kind === 'measure' ? 'crosshair' : '';
    if (!mode) return;
    const globe = this.viewer.scene.globe;
    const at = ([lon, lat]: [number, number] | Position) => {
      const c = Cartographic.fromDegrees(lon, lat);
      return Cartesian3.fromRadians(c.longitude, c.latitude, (globe.getHeight(c) ?? 0) + 1);
    };
    const dot = (position: [number, number] | Position, draw: Handle | 'centre' | 'corner' | undefined, size: number) =>
      this.points.add({ position: at(position), id: draw && { draw }, pixelSize: size, color: Color.WHITE, outlineColor: Color.BLACK, outlineWidth: 2, disableDepthTestDistance: Number.POSITIVE_INFINITY });
    const line = (positions: ([number, number] | Position)[]) => {
      if (positions.length < 2) return;
      // A straight line between far points runs under the ground, so follow it in small steps.
      const steps = 64;
      const along = positions.slice(1).flatMap((to, i) => {
        const from = positions[i]!;
        return Array.from({ length: steps }, (_, k): [number, number] => [from[0] + ((to[0] - from[0]) * k) / steps, from[1] + ((to[1] - from[1]) * k) / steps]);
      });
      const last = positions[positions.length - 1]!;
      this.lines.add({ positions: [...along, last].map(at), width: 3, material: Material.fromType('Color', { color: Color.ORANGE }) });
    };

    if (mode.kind === 'new') {
      const trail = this.pointer && mode.points.length ? [...mode.points, this.pointer] : mode.points;
      line(mode.type === 'polygon' && trail.length > 2 ? [...trail, trail[0]!] : trail);
      for (const p of mode.points) dot(p, undefined, 9);
    } else if (mode.kind === 'measure') {
      const { ruler } = mode;
      // Sampled along the geodesic, which also keeps long legs above the ground.
      const path = along(outline(ruler.tool, shownPoints(ruler, this.pointer), ruler.via), ruler.via ? 2000 : 400).map((s) => s.at);
      if (path.length) this.lines.add({ positions: path.map(at), width: 3, material: Material.fromType('Color', { color: Color.ORANGE }) });
      for (const p of ruler.points) dot(p, undefined, 9);
    } else if (mode.kind === 'shape') {
      const { geometry } = mode;
      if (geometry.type === 'point') {
        const [lon, lat] = geometry.position;
        this.markers.add({ position: Cartesian3.fromDegrees(lon, lat), id: { draw: handles(geometry)[0] }, image: pin([255, 149, 0, 255]), width: 40, height: 40, verticalOrigin: VerticalOrigin.BOTTOM, heightReference: HeightReference.CLAMP_TO_GROUND, disableDepthTestDistance: Number.POSITIVE_INFINITY });
      } else {
        for (const ring of rings(geometry)) line(geometry.type === 'polygon' ? [...ring, ring[0]!] : ring);
        for (const h of handles(geometry)) dot(h.position, h, h.kind === 'vertex' ? 12 : 7);
      }
    } else {
      const { box, rotation } = mode;
      const corner = overlayCorner(box, rotation);
      const centre: [number, number] = [(box.east + box.west) / 2, (box.north + box.south) / 2];
      dot(centre, 'centre', 14);
      dot(corner, 'corner', 14);
      line([centre, corner]);
    }
  }

  destroy() {
    clearTimeout(this.glide);
    this.input.destroy();
    if (this.viewer.isDestroyed()) return;
    for (const collection of [this.points, this.lines, this.markers, this.spot]) this.viewer.scene.primitives.remove(collection);
  }
}
