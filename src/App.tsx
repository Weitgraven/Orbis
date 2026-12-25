import { invoke, isTauri } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { useEffect, useRef, useState } from 'react';
import { APP_NAME } from './config';
import { formatLatLon } from './geo/coords';
import { Globe, type Status } from './globe/globe';
import { extent } from './kml/extent';
import type { Feature } from './kml/model';
import { screenOverlayStyle } from './kml/screenOverlay';
import { desktopIO } from './library/io';
import { Library } from './library/library';
import { DocumentLayer } from './render/layer';
import { getKey, openLink } from './native';
import { parseSettings, type Settings } from './settings';
import { runBenchmark } from './spike/benchmark';
import { strings } from './strings';
import { Balloon } from './ui/Balloon';
import { SettingsDialog } from './ui/SettingsDialog';
import { Sidebar } from './ui/Sidebar';

const STORAGE_KEY = 'orbis.settings';
const TOOLS = [strings.placemark, strings.path, strings.polygon, strings.overlay, strings.ruler, strings.timeSlider];

const metres = (value: number) =>
  Math.abs(value) >= 10_000 ? `${Math.round(value / 1000).toLocaleString('en')} km` : `${Math.round(value).toLocaleString('en')} m`;

export function App() {
  const container = useRef<HTMLDivElement>(null);
  const credits = useRef<HTMLDivElement>(null);
  const globe = useRef<Globe>(null);
  const [settings, setSettings] = useState(() => parseSettings(localStorage.getItem(STORAGE_KEY)));
  const [hasEsriKey, setHasEsriKey] = useState(false);
  const [status, setStatus] = useState<Status>({ eyeAltitude: 0 });
  const [errors, setErrors] = useState<string[]>([]);
  const [dialog, setDialog] = useState(false);
  const [running, setRunning] = useState(false);
  const [report, setReport] = useState('');
  const [ready, setReady] = useState<Globe>();
  const [library, setLibrary] = useState<Library>();
  const [version, setVersion] = useState(0);
  const [selected, setSelected] = useState<string>();
  const [opening, setOpening] = useState(false);

  const addError = (message: string) =>
    setErrors((previous) => (previous.includes(message) ? previous : [...previous, message]));
  const checkKeys = () => getKey('esri').then((key) => setHasEsriKey(key !== null), () => setHasEsriKey(false));

  function goTo(feature: Feature) {
    if (feature.lookAt) return void globe.current?.lookAt(feature.lookAt);
    const place = extent(feature);
    if (place) void globe.current?.flyTo({ ...place, name: feature.name });
  }

  // Files are opened once the globe stands, so that heights and layer order are right.
  useEffect(() => {
    const current = ready;
    if (!current || current.viewer.isDestroyed()) return;
    const files = new Library(desktopIO, (doc, resolve, enabled, onLod) => new DocumentLayer(current.viewer, doc, resolve, enabled, onLod));
    files.onChange = () => setVersion((v) => v + 1);
    files.view = () => current.viewBounds();
    current.onPick = (id) => setSelected(id);
    const stopped = current.viewer.camera.moveEnd.addEventListener(() => files.viewStopped());
    setLibrary(files);

    const openWaiting = async () => {
      const paths = await invoke<string[]>('take_opened');
      if (!paths.length) return;
      setOpening(true);
      for (const path of paths) {
        const before = files.roots.length;
        try {
          await files.open(path);
          const added = files.roots[before];
          if (added && path === paths[paths.length - 1]) goTo(added);
        } catch (error) {
          addError(`${strings.openFailed} ${path}: ${error instanceof Error ? error.message : String(error)}`);
        }
      }
      setOpening(false);
    };
    const listening = listen('open-files', () => void openWaiting());
    void listening.then(openWaiting);

    return () => {
      stopped();
      void listening.then((stop) => stop());
      files.destroy();
    };
  }, [ready]);

  useEffect(() => {
    document.title = APP_NAME;
    let current: Globe;
    try {
      current = new Globe(container.current!, credits.current!, addError, setStatus);
    } catch (error) {
      addError(`${strings.globeFailed} ${String(error)}`);
      return;
    }
    globe.current = current;
    let disposed = false;

    void (async () => {
      await checkKeys();
      const autorun = isTauri() ? await invoke<{ minutes: number; sharpness: number | null } | null>('autorun') : null;
      const sharpness = autorun?.sharpness;
      await current.apply(
        sharpness === 1 || sharpness === 1.5 || sharpness === 2 ? { ...settings, sharpness } : settings,
      );
      if (disposed) return;
      setReady(current);
      if (autorun) await start(autorun.minutes, true);
    })();

    // Links in the attribution must not navigate the app away.
    const onClick = (event: MouseEvent) => {
      const link = (event.target as HTMLElement).closest('a[href^="http"]') as HTMLAnchorElement | null;
      if (!link) return;
      event.preventDefault();
      openLink(link.href);
    };
    document.addEventListener('click', onClick);

    return () => {
      disposed = true;
      document.removeEventListener('click', onClick);
      current.destroy();
    };
    // The globe is created once; later changes go through change().
  }, []);

  function change(patch: Partial<Settings>) {
    const next = { ...settings, ...patch };
    setSettings(next);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    const applied = globe.current?.apply(next);
    // Heights of drawn files depend on the terrain.
    if (patch.showTerrain !== undefined) void applied?.then(() => library?.rebuild());
  }

  function keysChanged() {
    setErrors([]);
    void checkKeys();
    void globe.current?.apply(settings);
  }

  async function start(minutes: number, quit = false) {
    const { viewer, buildings } = globe.current!;
    setDialog(false);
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
    if (!quit) setDialog(true);
  }

  return (
    <>
      <Sidebar
        settings={settings}
        hasEsriKey={hasEsriKey}
        change={change}
        onGo={(place) => void globe.current?.flyTo(place)}
        onSettings={() => setDialog(true)}
        places={{
          library,
          selected,
          onOpen: () => void invoke('pick_files'),
          onSelect: (feature) => setSelected(feature.id),
          onGo: (feature) => {
            setSelected(feature.id);
            goTo(feature);
          },
        }}
      />
      <nav>
        {TOOLS.map((tool) => (
          <button key={tool} disabled title={strings.laterPhase}>
            {tool}
          </button>
        ))}
      </nav>
      <main>
        <div ref={container} className="globe" />
        {library?.screens().map((s) => <img key={s.id} className="screen-overlay" alt="" src={s.url} style={screenOverlayStyle(s.screen)} />)}
        <div className="notices">
          {opening && <div>{strings.opening}</div>}
          {library?.pendingHosts.map((host) => (
            <div key={host}>
              {strings.wantsHost} <strong>{host}</strong>.
              <button onClick={() => void library.allowHost(host)}>{strings.allow}</button>
              <button onClick={() => library.refuseHost(host)}>{strings.notNow}</button>
            </div>
          ))}
          {running && <div>{strings.running}</div>}
          {errors.map((message) => (
            <div key={message} className="error">
              {message}
              <button aria-label={strings.close} onClick={() => setErrors((all) => all.filter((m) => m !== message))}>
                ×
              </button>
            </div>
          ))}
        </div>
        {library && selected && <Balloon library={library} id={selected} version={version} onClose={() => setSelected(undefined)} />}
      </main>
      <footer>
        <span className="coords">{status.lat !== undefined && formatLatLon(status.lat, status.lon!)}</span>
        <span>{status.elevation !== undefined && `${strings.elevation} ${metres(status.elevation)}`}</span>
        <span>{`${strings.eyeAltitude} ${metres(status.eyeAltitude)}`}</span>
        <div ref={credits} className="credits" />
      </footer>
      {dialog && (
        <SettingsDialog settings={settings} change={change} onKeys={keysChanged} onClose={() => setDialog(false)}>
          <button disabled={!ready} onClick={() => void start(0)}>
            {strings.runBenchmark}
          </button>
          <button disabled={!ready} onClick={() => void start(10)}>
            {strings.runSoak}
          </button>
          {report && <pre>{report}</pre>}
        </SettingsDialog>
      )}
    </>
  );
}
