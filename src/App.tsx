import { invoke, isTauri } from '@tauri-apps/api/core';
import { CesiumWidget, ImageryLayer, type Cesium3DTileset } from 'cesium';
import { useEffect, useRef, useState } from 'react';
import { APP_NAME } from './config';
import { pdokBuildings } from './sources/buildings';
import { eoxImagery, pdokImagery } from './sources/imagery';
import { combinedTerrain } from './sources/terrain';
import { runBenchmark } from './spike/benchmark';
import { strings } from './strings';

export function App() {
  const container = useRef<HTMLDivElement>(null);
  const globe = useRef<{ viewer: CesiumWidget; buildings?: Cesium3DTileset }>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [running, setRunning] = useState(false);
  const [report, setReport] = useState('');
  const [ready, setReady] = useState(false);

  const addError = (message: string) =>
    setErrors((previous) => (previous.includes(message) ? previous : [...previous, message]));

  useEffect(() => {
    document.title = APP_NAME;
    let viewer: CesiumWidget;
    try {
      // CesiumWidget, not Viewer: Viewer's widgets need eval, which our CSP forbids.
      viewer = new CesiumWidget(container.current!, {
        baseLayer: false,
        contextOptions: { webgl: { powerPreference: 'high-performance' } },
      });
    } catch (error) {
      addError(`${strings.globeFailed} ${String(error)}`);
      return;
    }
    viewer.scene.globe.depthTestAgainstTerrain = true;
    const current: NonNullable<typeof globe.current> = { viewer };
    globe.current = current;
    let disposed = false;

    void (async () => {
      for (const source of [eoxImagery, pdokImagery]) {
        viewer.imageryLayers.add(new ImageryLayer(await source.create(addError)));
      }
      const terrain = await combinedTerrain.create(addError);
      if (disposed) return;
      viewer.terrainProvider = terrain;
      try {
        const buildings = await pdokBuildings.create(addError);
        if (disposed) return;
        current.buildings = viewer.scene.primitives.add(buildings) as Cesium3DTileset;
      } catch {
        addError(`${strings.buildingsFailed} PDOK`);
      }
      setReady(true);
      if (isTauri()) {
        const minutes = await invoke<number | null>('autorun_minutes');
        if (minutes !== null) await start(minutes, true);
      }
    })();

    return () => {
      disposed = true;
      viewer.destroy();
    };
    // The viewer is created once.
  }, []);

  async function start(minutes: number, quit = false) {
    const { viewer, buildings } = globe.current!;
    setRunning(true);
    const result = JSON.stringify(await runBenchmark(viewer, buildings, minutes), null, 2);
    setRunning(false);
    try {
      const path = await invoke<string>('save_report', { report: result });
      setReport(`${strings.saved} ${path}\n${result}`);
      if (quit) await invoke('quit');
    } catch {
      setReport(`${strings.notSaved}\n${result}`);
    }
  }

  return (
    <>
      <div ref={container} className="globe" />
      <div className="panel">
        {running ? (
          strings.running
        ) : (
          <>
            <button disabled={!ready} onClick={() => void start(0)}>
              {strings.runBenchmark}
            </button>
            <button disabled={!ready} onClick={() => void start(10)}>
              {strings.runSoak}
            </button>
          </>
        )}
        {errors.map((message) => (
          <div key={message} className="error">
            {message}
          </div>
        ))}
        {report && !running && <pre>{report}</pre>}
      </div>
    </>
  );
}
