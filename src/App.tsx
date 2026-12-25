import { invoke, isTauri } from '@tauri-apps/api/core';
import { useEffect, useRef, useState } from 'react';
import { APP_NAME } from './config';
import { formatLatLon } from './geo/coords';
import { Globe, type Status } from './globe/globe';
import { getKey, openLink } from './native';
import { parseSettings, type Settings } from './settings';
import { runBenchmark } from './spike/benchmark';
import { strings } from './strings';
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
  const [ready, setReady] = useState(false);

  const addError = (message: string) =>
    setErrors((previous) => (previous.includes(message) ? previous : [...previous, message]));
  const checkKeys = () => getKey('esri').then((key) => setHasEsriKey(key !== null), () => setHasEsriKey(false));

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
      setReady(true);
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
    void globe.current?.apply(next);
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
        <div className="notices">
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
