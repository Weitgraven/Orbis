import {
  CameraEventType,
  Cartesian2,
  Cartesian3,
  Cartographic,
  CesiumTerrainProvider,
  CesiumWidget,
  EllipsoidTerrainProvider,
  HeadingPitchRange,
  ImageryLayer,
  Ion,
  KeyboardEventModifier,
  Math as CesiumMath,
  Matrix4,
  ScreenSpaceEventHandler,
  ScreenSpaceEventType,
  type Cesium3DTileset,
  type TerrainProvider,
} from 'cesium';
import { ellipsoidToSeaLevel } from '../geo/heights';
import { viewTargetHeight } from '../geo/viewTarget';
import { getKey } from '../native';
import type { Place } from '../search/results';
import { resolutionScaleFor, type Settings } from '../settings';
import { releases, years, type Spot } from '../time/fetch';
import { stepFor } from '../time/history';
import { pdokBuildings, skinBuildings } from '../sources/buildings';
import { PDOK_CURRENT, eoxImagery, esriImagery, pdokImagery, waybackImagery } from '../sources/imagery';
import { combinedTerrain, groundHeights, openGroundHeight } from '../sources/terrain';
import type { ReportError } from '../sources/types';
import { strings } from '../strings';
import { cameraPose, type Pose } from '../tour/pose';
import type { Step } from '../tour/read';
import type { Stop } from '../tour/timeline';
import { renderWhenNeeded } from './idle';
import { dutchNames, worldNames } from '../sources/labels';

export interface Status {
  lat?: number;
  lon?: number;
  /** Metres above sea level. */
  elevation?: number;
  eyeAltitude: number;
  /** Whole degrees clockwise from north. */
  heading: number;
  /** Metres per pixel in the middle of the screen. */
  scale?: number;
}

/** Longitude, latitude and height of the first view: the Netherlands, or the whole earth with Europe towards the viewer. */
const START = { near: [5.3, 52.2, 600_000], space: [5.3, 40, 16_000_000] } as const;

export class Globe {
  readonly viewer: CesiumWidget;
  buildings?: Cesium3DTileset;
  private names: ImageryLayer[] = [];
  private roofsId?: string;
  /** Called with a feature id when something from a KML file is clicked. */
  onPick: (id: string) => void = () => {};
  /** True while clicks belong to drawing. */
  drawing: () => boolean = () => false;
  private photos?: ImageryLayer;
  private world?: ImageryLayer;
  private worldId?: string;
  private terrain?: TerrainProvider;
  private terrainKey?: string | null;
  private readonly flat = new EllipsoidTerrainProvider();
  private queue = Promise.resolve();
  private photosId?: string;
  private settings?: Settings;
  /** The imagery date chosen with the time slider; none means current. */
  private time?: string;
  private flight = 0;
  private readonly input: ScreenSpaceEventHandler;
  private readonly stopRendering: () => void;
  private readonly onError: ReportError;

  constructor(container: HTMLElement, credits: HTMLElement, onError: ReportError, onStatus: (status: Status) => void, fromSpace = false) {
    this.onError = onError;
    // CesiumWidget, not Viewer: Viewer's widgets need eval, which our CSP forbids.
    this.viewer = new CesiumWidget(container, {
      baseLayer: false,
      creditContainer: credits,
      useBrowserRecommendedResolution: false,
      // Simulation time stands still here; it must never be a reason to draw.
      maximumRenderTimeChange: Infinity,
      contextOptions: { webgl: { powerPreference: 'high-performance' } },
    });
    this.viewer.scene.globe.depthTestAgainstTerrain = true;
    this.stopRendering = renderWhenNeeded(this.viewer.scene);

    const controller = this.viewer.scene.screenSpaceCameraController;
    // Far enough to hold the whole earth with room around it; without a limit it shrinks to nothing.
    controller.maximumZoomDistance = 30_000_000;
    controller.zoomEventTypes = [CameraEventType.RIGHT_DRAG, CameraEventType.WHEEL, CameraEventType.PINCH];
    controller.tiltEventTypes = [
      CameraEventType.MIDDLE_DRAG,
      CameraEventType.PINCH,
      { eventType: CameraEventType.LEFT_DRAG, modifier: KeyboardEventModifier.SHIFT },
      { eventType: CameraEventType.LEFT_DRAG, modifier: KeyboardEventModifier.CTRL },
    ];
    controller.lookEventTypes = [{ eventType: CameraEventType.LEFT_DRAG, modifier: KeyboardEventModifier.ALT }];

    this.viewer.camera.setView({ destination: fromSpace ? Cartesian3.fromDegrees(...START.space) : Cartesian3.fromDegrees(...START.near) });
    window.addEventListener('keydown', this.onKey);

    let pointer: Cartesian2 | undefined;
    let last = 0;
    this.input = new ScreenSpaceEventHandler(this.viewer.canvas);
    this.input.setInputAction((move: { endPosition: Cartesian2 }) => {
      pointer = Cartesian2.clone(move.endPosition);
    }, ScreenSpaceEventType.MOUSE_MOVE);
    this.input.setInputAction((click: { position: Cartesian2 }) => {
      const id: unknown = (this.viewer.scene.pick(click.position) as { id?: unknown } | undefined)?.id;
      if (typeof id === 'string' && !this.drawing()) this.onPick(id.split('#')[0]!);
    }, ScreenSpaceEventType.LEFT_CLICK);
    this.viewer.scene.postRender.addEventListener(() => {
      const now = performance.now();
      if (now - last < 100) return;
      last = now;
      onStatus(this.status(pointer));
    });
  }

  private status(pointer?: Cartesian2): Status {
    const eye = this.viewer.camera.positionCartographic;
    const lonLat = (c: Cartographic) => [CesiumMath.toDegrees(c.longitude), CesiumMath.toDegrees(c.latitude)] as const;
    const status: Status = {
      eyeAltitude: ellipsoidToSeaLevel(eye.height, ...lonLat(eye)),
      heading: Math.round(CesiumMath.toDegrees(this.viewer.camera.heading)) % 360,
    };
    status.scale = this.scale();
    const ray = pointer && this.viewer.camera.getPickRay(pointer);
    const hit = ray && this.viewer.scene.globe.pick(ray, this.viewer.scene);
    if (hit) {
      const c = Cartographic.fromCartesian(hit);
      const [lon, lat] = lonLat(c);
      status.lon = lon;
      status.lat = lat;
      if (this.viewer.terrainProvider !== this.flat) status.elevation = ellipsoidToSeaLevel(c.height, lon, lat);
    }
    return status;
  }

  private scale(): number | undefined {
    const { camera, canvas } = this.viewer;
    const [x, y] = [canvas.clientWidth / 2, canvas.clientHeight / 2];
    const left = camera.pickEllipsoid(new Cartesian2(x - 30, y));
    const right = camera.pickEllipsoid(new Cartesian2(x + 30, y));
    return left && right && Cartesian3.distance(left, right) / 60;
  }

  /** Brings the globe in line with the settings and stored keys. Calls run one after another. */
  apply(settings: Settings) {
    this.settings = settings;
    this.queue = this.queue.then(() => this.applyNow(settings)).catch((error: unknown) => this.onError(String(error)));
    return this.queue;
  }

  private async applyNow(settings: Settings) {
    if (this.viewer.isDestroyed()) return;
    const [esriKey, ionKey] = await Promise.all([getKey('esri'), getKey('ion')]).catch((error: unknown) => {
      this.onError(`${strings.keyFailed} ${String(error)}`);
      return [null, null];
    });
    this.viewer.resolutionScale = resolutionScaleFor(settings.sharpness, window.devicePixelRatio);

    const time = this.time;
    const unread = (error: unknown) => {
      this.onError(`${strings.historyFailed} ${String(error)}`);
      return [];
    };
    // Older imagery of the world comes from Wayback, for those with an Esri key.
    const release = time && esriKey ? stepFor(await releases().catch(unread), time) : undefined;
    const year = time ? stepFor(await years().catch(unread), time) : undefined;
    if (this.viewer.isDestroyed()) return;
    const wanted = release ? `wayback:${release.id}` : settings.worldImagery === 'esri' && esriKey ? `esri:${esriKey}` : 'eox';
    if (wanted !== this.worldId) {
      let provider;
      try {
        const source = release ? waybackImagery(release.id) : wanted === 'eox' ? eoxImagery : esriImagery(esriKey!);
        provider = await source.create(this.onError);
      } catch (error) {
        this.onError(`${strings.esriFailed} ${error instanceof Error ? error.message : String(error)}`);
        provider = await eoxImagery.create(this.onError);
      }
      if (this.world) this.viewer.imageryLayers.remove(this.world);
      this.world = new ImageryLayer(provider);
      this.viewer.imageryLayers.add(this.world, 0);
      this.worldId = wanted;
    }

    const photos = year?.layer ?? PDOK_CURRENT;
    if (!this.photos || this.photosId !== photos) {
      const layer = new ImageryLayer(await pdokImagery(photos).create(this.onError));
      // Straight above the world, so that image overlays stay on top.
      if (this.photos) this.viewer.imageryLayers.remove(this.photos);
      this.viewer.imageryLayers.add(layer, 1);
      this.photos = layer;
      this.photosId = photos;
    }
    this.photos.show = settings.showPhotos;

    if (settings.showNames && !this.names.length) {
      // Above the photos; image overlays of files are added later and stay on top.
      this.names = await Promise.all([worldNames, dutchNames].map(async (source) =>
        // The world overlay stops at level 14: close by, its names would be huge and blurred.
        new ImageryLayer(await source.create(this.onError), source === worldNames ? { maximumTerrainLevel: 14 } : {})));
      if (this.viewer.isDestroyed()) return;
      this.names.forEach((layer, i) => this.viewer.imageryLayers.add(layer, this.viewer.imageryLayers.indexOf(this.photos!) + 1 + i));
    }
    for (const layer of this.names) layer.show = settings.showNames;

    if (settings.showTerrain && (!this.terrain || this.terrainKey !== ionKey)) {
      let ion: CesiumTerrainProvider | undefined;
      if (ionKey) {
        Ion.defaultAccessToken = ionKey;
        ion = await CesiumTerrainProvider.fromIonAssetId(1).catch(() => {
          this.onError(strings.ionFailed);
          return undefined;
        });
      }
      this.terrain = await combinedTerrain(ion).create(this.onError);
      this.terrainKey = ionKey;
    }
    if (this.viewer.isDestroyed()) return;
    this.viewer.terrainProvider = settings.showTerrain ? this.terrain! : this.flat;

    const showBuildings = settings.showBuildings && settings.showTerrain;
    if (showBuildings && !this.buildings) {
      try {
        const buildings = await pdokBuildings.create(this.onError);
        if (this.viewer.isDestroyed()) return;
        this.buildings = this.viewer.scene.primitives.add(buildings) as Cesium3DTileset;
      } catch {
        this.onError(`${strings.buildingsFailed} PDOK`);
      }
    }
    if (this.buildings) this.buildings.show = showBuildings;
    await this.skinBuildings(settings.showPhotos ? photos : undefined);
  }

  /** Lays the aerial photos that are on the ground over the roofs too. */
  private async skinBuildings(photos?: string) {
    if (!this.buildings || this.roofsId === photos) return;
    // A layer belongs to one collection, so the buildings get their own.
    const layer = photos ? new ImageryLayer(await pdokImagery(photos).create(this.onError)) : undefined;
    if (this.viewer.isDestroyed()) return;
    skinBuildings(this.buildings, layer);
    this.roofsId = photos;
  }

  setTime(time?: string) {
    this.time = time;
    return this.settings ? this.apply(this.settings) : Promise.resolve();
  }

  /** The point in the middle of the screen, with the tile zoom that fits the height. */
  spot(): Spot | undefined {
    const { camera, scene, canvas } = this.viewer;
    const ray = camera.getPickRay(new Cartesian2(canvas.clientWidth / 2, canvas.clientHeight / 2));
    const hit = ray && scene.globe.pick(ray, scene);
    if (!hit) return undefined;
    const c = Cartographic.fromCartesian(hit);
    const zoom = Math.max(8, Math.min(17, Math.round(Math.log2(3.5e7 / Math.max(1, camera.positionCartographic.height)))));
    return { lon: Number(CesiumMath.toDegrees(c.longitude).toFixed(4)), lat: Number(CesiumMath.toDegrees(c.latitude).toFixed(4)), zoom };
  }

  async flyTo(place: Place) {
    const request = ++this.flight;
    const terrainOn = this.viewer.terrainProvider !== this.flat;
    const height = await viewTargetHeight(terrainOn, () => openGroundHeight(place.lon, place.lat));
    // A newer search wins over a slow height lookup.
    if (request !== this.flight || this.viewer.isDestroyed()) return;
    this.viewer.camera.flyToBoundingSphere(
      { center: Cartesian3.fromDegrees(place.lon, place.lat, height), radius: 1 } as never,
      { offset: new HeadingPitchRange(0, CesiumMath.toRadians(-60), place.range), duration: 3 },
    );
  }

  /** Ground heights above sea level along a route, NaN where unknown. Also works with the terrain hidden. */
  async groundProfile(points: [number, number][]): Promise<number[]> {
    const heights = this.terrain
      ? await groundHeights(this.terrain, points, NaN)
      : await Promise.all(points.map(([lon, lat]) => openGroundHeight(lon, lat).catch(() => NaN)));
    return heights.map((height, i) => ellipsoidToSeaLevel(height, ...points[i]!));
  }

  /** The part of the world on screen, in degrees. */
  viewBounds() {
    const r = this.viewer.camera.computeViewRectangle();
    const degrees = CesiumMath.toDegrees;
    return r
      ? { west: degrees(r.west), south: degrees(r.south), east: degrees(r.east), north: degrees(r.north) }
      : { west: -180, south: -90, east: 180, north: 90 };
  }

  /** A KML LookAt: the point, and where to look at it from. */
  async lookAt(at: { lon: number; lat: number; alt: number; heading: number; tilt: number; range: number }) {
    const request = ++this.flight;
    const terrainOn = this.viewer.terrainProvider !== this.flat;
    const ground = await viewTargetHeight(terrainOn, () => openGroundHeight(at.lon, at.lat));
    if (request !== this.flight || this.viewer.isDestroyed()) return;
    this.viewer.camera.flyToBoundingSphere(
      { center: Cartesian3.fromDegrees(at.lon, at.lat, ground + at.alt), radius: 1 } as never,
      { offset: new HeadingPitchRange(CesiumMath.toRadians(at.heading), CesiumMath.toRadians(at.tilt - 90), at.range), duration: 3 },
    );
  }

  /** Where the camera stands now. */
  pose(): Pose {
    const { camera } = this.viewer;
    const at = camera.positionCartographic;
    const degrees = CesiumMath.toDegrees;
    return { lon: degrees(at.longitude), lat: degrees(at.latitude), height: at.height, heading: degrees(camera.heading), pitch: degrees(camera.pitch), roll: degrees(camera.roll) };
  }

  setPose({ lon, lat, height, heading, pitch, roll }: Pose) {
    const radians = CesiumMath.toRadians;
    this.viewer.camera.setView({
      destination: Cartesian3.fromDegrees(lon, lat, height),
      orientation: { heading: radians(heading), pitch: radians(pitch), roll: radians(roll) },
    });
  }

  /** The steps of a tour with every view turned into a camera position, which needs ground heights. */
  async tourStops(steps: Step[]): Promise<Stop[]> {
    // A search or LookAt still on its way must not take the camera from the tour.
    this.flight++;
    this.viewer.camera.cancelFlight();
    const terrainOn = this.viewer.terrainProvider !== this.flat;
    return Promise.all(
      steps.map(async (step): Promise<Stop> => {
        if (step.type !== 'fly') return step;
        const { view } = step;
        const ground = await viewTargetHeight(terrainOn, () => openGroundHeight(view.lon, view.lat));
        return { type: 'fly', duration: step.duration, smooth: step.smooth, pose: cameraPose(view, ground) };
      }),
    );
  }

  /** N: turn north up. R: also look straight down. Both keep the point in the middle of the screen. */
  private orient(straightDown: boolean) {
    const { camera, scene, canvas } = this.viewer;
    const ray = camera.getPickRay(new Cartesian2(canvas.clientWidth / 2, canvas.clientHeight / 2));
    const target = ray && scene.globe.pick(ray, scene);
    if (!target) {
      camera.setView({ orientation: { heading: 0, pitch: straightDown ? -CesiumMath.PI_OVER_TWO : camera.pitch } });
      return;
    }
    const range = Cartesian3.distance(camera.position, target);
    const pitch = straightDown ? -CesiumMath.PI_OVER_TWO : camera.pitch;
    camera.lookAt(target, new HeadingPitchRange(0, pitch, range));
    camera.lookAtTransform(Matrix4.IDENTITY);
  }

  northUp() {
    this.orient(false);
  }

  /** One step closer (1) or further away (-1), along the line of sight. */
  zoom(direction: 1 | -1) {
    const camera = this.viewer.camera;
    const at = camera.positionCartographic;
    const above = Math.max(at.height - (this.viewer.scene.globe.getHeight(at) ?? 0), 20);
    if (direction > 0) camera.zoomIn(above * 0.4);
    else camera.zoomOut(above * 0.65);
  }

  /** Metres above sea level. */
  eyeAltitude(): number {
    const { height, longitude, latitude } = this.viewer.camera.positionCartographic;
    return ellipsoidToSeaLevel(height, CesiumMath.toDegrees(longitude), CesiumMath.toDegrees(latitude));
  }

  /** Brings the eye to a height above sea level, towards or away from the middle of the screen. */
  eyeTo(altitude: number) {
    const { camera, scene, canvas } = this.viewer;
    camera.cancelFlight();
    const at = camera.positionCartographic;
    const floor = Math.max(scene.globe.getHeight(at) ?? 0, 0) + 20;
    const wanted = Math.min(Math.max(altitude + at.height - this.eyeAltitude(), floor), 30_000_000);
    const ray = camera.getPickRay(new Cartesian2(canvas.clientWidth / 2, canvas.clientHeight / 2));
    const target = ray && scene.globe.pick(ray, scene);
    const base = target ? Cartographic.fromCartesian(target).height : 0;
    if (!target || at.height - base < 1) {
      camera.position = Cartesian3.fromRadians(at.longitude, at.latitude, wanted);
      return;
    }
    // Along the line of sight, so that what is in the middle stays there.
    const share = Math.max(wanted - base, 20) / (at.height - base);
    camera.position = Cartesian3.lerp(target, camera.position, share, new Cartesian3());
  }

  private readonly onKey = (event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if ((event.target as HTMLElement).closest('input, textarea, select, dialog')) return;
    if (event.key === 'n' || event.key === 'N') this.orient(false);
    if (event.key === 'r' || event.key === 'R') this.orient(true);
  };

  destroy() {
    window.removeEventListener('keydown', this.onKey);
    this.input.destroy();
    this.stopRendering();
    this.viewer.destroy();
  }
}
