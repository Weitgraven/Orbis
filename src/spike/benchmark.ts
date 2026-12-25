import { Cartesian3, HeadingPitchRange, Math as CesiumMath, Matrix4, type Cesium3DTileset, type CesiumWidget } from 'cesium';
import { summarizeFrames } from './stats';

/** lon, lat, height of the point looked at (ellipsoidal), distance, pitch, seconds of flight, seconds of orbit */
const ROUTE = [
  { name: 'Utrecht', lon: 5.1214, lat: 52.0907, h: 50, range: 700, pitch: -25, fly: 6, orbit: 15 },
  { name: 'Rotterdam', lon: 4.479, lat: 51.9225, h: 45, range: 1200, pitch: -30, fly: 8, orbit: 15 },
  { name: 'Amsterdam', lon: 4.8952, lat: 52.3702, h: 45, range: 900, pitch: -30, fly: 8, orbit: 15 },
  { name: 'Vaalserberg border', lon: 6.0209, lat: 50.7547, h: 370, range: 3000, pitch: -20, fly: 8, orbit: 15 },
  { name: 'Alps', lon: 7.6586, lat: 45.9763, h: 3500, range: 12000, pitch: -20, fly: 8, orbit: 10 },
  { name: 'Europe', lon: 5, lat: 50, h: 0, range: 6_000_000, pitch: -89, fly: 6, orbit: 5 },
];

function fly(viewer: CesiumWidget, stop: (typeof ROUTE)[number]) {
  const target = Cartesian3.fromDegrees(stop.lon, stop.lat, stop.h);
  return new Promise<void>((resolve) => {
    viewer.camera.flyToBoundingSphere(
      { center: target, radius: 1 } as never,
      {
        offset: new HeadingPitchRange(0, CesiumMath.toRadians(stop.pitch), stop.range),
        duration: stop.fly,
        complete: () => resolve(),
        cancel: () => resolve(),
      },
    );
  });
}

function orbit(viewer: CesiumWidget, stop: (typeof ROUTE)[number]) {
  const target = Cartesian3.fromDegrees(stop.lon, stop.lat, stop.h);
  const start = performance.now();
  return new Promise<void>((resolve) => {
    const turn = () => {
      const t = (performance.now() - start) / 1000;
      const heading = (t / stop.orbit) * Math.PI;
      viewer.camera.lookAt(target, new HeadingPitchRange(heading, CesiumMath.toRadians(stop.pitch), stop.range));
      if (t < stop.orbit) requestAnimationFrame(turn);
      else {
        viewer.camera.lookAtTransform(Matrix4.IDENTITY);
        resolve();
      }
    };
    turn();
  });
}

function gpuName(viewer: CesiumWidget) {
  const gl = (viewer.scene as unknown as { context: { _gl: WebGL2RenderingContext } }).context._gl;
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  return info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : 'unknown';
}

export async function runBenchmark(viewer: CesiumWidget, buildings: Cesium3DTileset | undefined, minutes: number) {
  let frames: number[] = [];
  let last = performance.now();
  let active = true;
  let contextLost = 0;
  const errors: string[] = [];
  const onLost = () => contextLost++;
  const onRenderError = (_: unknown, error: unknown) => errors.push(String(error));
  viewer.canvas.addEventListener('webglcontextlost', onLost);
  viewer.scene.renderError.addEventListener(onRenderError);

  const tick = (now: number) => {
    frames.push(now - last);
    last = now;
    if (active) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);

  const started = performance.now();
  const segments: object[] = [];
  const all: number[] = [];
  let loop = 0;
  do {
    loop++;
    for (const stop of ROUTE) {
      frames = [];
      await fly(viewer, stop);
      await orbit(viewer, stop);
      for (const f of frames) all.push(f);
      const heap = (performance as { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize;
      segments.push({
        loop,
        name: stop.name,
        ...summarizeFrames(frames),
        buildingsMB: Math.round((buildings?.totalMemoryUsageInBytes ?? 0) / 1e6),
        jsHeapMB: heap ? Math.round(heap / 1e6) : null,
      });
    }
  } while (performance.now() - started < minutes * 60_000);

  active = false;
  viewer.canvas.removeEventListener('webglcontextlost', onLost);
  viewer.scene.renderError.removeEventListener(onRenderError);

  return {
    date: new Date().toISOString(),
    userAgent: navigator.userAgent,
    gpu: gpuName(viewer),
    window: { width: viewer.canvas.width, height: viewer.canvas.height, pixelRatio: window.devicePixelRatio },
    total: summarizeFrames(all),
    contextLost,
    renderErrors: errors,
    segments,
  };
}
