import { invoke, isTauri } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { useEffect, useRef, useState } from 'react';
import { APP_NAME } from './config';
import { formatLatLon } from './geo/coords';
import { Globe, type Status } from './globe/globe';
import { scaleBar } from './globe/altitude';
import { Draw } from './draw/draw';
import { isEditable } from './draw/shape';
import { outline, type Ruler, type RulerTool } from './draw/ruler';
import { formatAltitude, formatHeight, resolveUnits, type LonLat } from './geo/measure';
import { Profile } from './ui/Profile';
import { TimeSlider } from './ui/TimeSlider';
import { TourBar } from './ui/TourBar';
import type { Spot } from './time/fetch';
import { RulerPanel } from './ui/Ruler';
import * as edits from './kml/edit';
import { extent } from './kml/extent';
import type { Feature, Geometry, KmlDocument } from './kml/model';
import { resolveStyle } from './kml/styles';
import { screenOverlayStyle } from './kml/screenOverlay';
import { desktopIO } from './library/io';
import { Library } from './library/library';
import { DocumentLayer } from './render/layer';
import { getKey, openLink, setWindowFullScreen, type KeyName } from './native';
import { parseSettings, STORAGE_KEY, type Settings } from './settings';
import { runBenchmark } from './spike/benchmark';
import { strings } from './strings';
import { isFullScreenKey } from './ui/fullScreen';
import { Altimeter } from './ui/Altimeter';
import { Ask, type Question } from './ui/Ask';
import { Balloon } from './ui/Balloon';
import { IconButton } from './ui/IconButton';
import { SettingsDialog } from './ui/SettingsDialog';
import type { Action } from './ui/Places';
import { Properties } from './ui/Properties';
import { Sidebar } from './ui/Sidebar';
import { around } from './search/results';
import { findRoute, type Travel } from './search/route';
import { showStyle } from './ui/style';

const ground = { altitudeMode: 'clampToGround' as const, extrude: false };

export function App() {
  const container = useRef<HTMLDivElement>(null);
  const credits = useRef<HTMLDivElement>(null);
  const footer = useRef<HTMLElement>(null);
  const globe = useRef<Globe>(null);
  const [settings, setSettings] = useState(() => parseSettings(localStorage.getItem(STORAGE_KEY)));
  const [hasEsriKey, setHasEsriKey] = useState(false);
  const [hasRouteKey, setHasRouteKey] = useState(false);
  /** Set when a stop was searched for: it may be off the screen, so the view follows the route. */
  const showWholeRoute = useRef(false);
  const [status, setStatus] = useState<Status>({ eyeAltitude: 0, heading: 0 });
  const [errors, setErrors] = useState<string[]>([]);
  const [dialog, setDialog] = useState(false);
  const [running, setRunning] = useState(false);
  const [report, setReport] = useState('');
  const [ready, setReady] = useState<Globe>();
  const [library, setLibrary] = useState<Library>();
  const [version, setVersion] = useState(0);
  const [selected, setSelected] = useState<string>();
  const [opening, setOpening] = useState(false);
  const [editing, setEditing] = useState<string>();
  const [hint, setHint] = useState('');
  const [question, setQuestion] = useState<Question>();
  const [ruler, setRuler] = useState<{ state: Ruler; pointer?: LonLat }>();
  const [profile, setProfile] = useState<LonLat[]>();
  const draw = useRef<Draw>(null);
  const [slider, setSlider] = useState(false);
  /** Only the globe and the status bar, over the whole screen. */
  const [full, setFull] = useState(false);
  /** Only the globe and the status bar; apart from full screen, which keeps the panels. */
  const [bare, setBare] = useState(false);
  const [travel, setTravel] = useState<Travel>('car');
  const [loading, setLoading] = useState(false);
  /** A just made item: cancelling its properties takes it away again. */
  const fresh = useRef<string>(undefined);
  const [time, setTime] = useState<string>();
  /** The tour being played. */
  const [tour, setTour] = useState<string>();
  const [spot, setSpot] = useState<Spot>();
  const [imageryLabel, setImageryLabel] = useState('');
  /** The moment KML times are held against; the layers read the ref. */
  const [moment, setMoment] = useState<number>();
  const momentRef = useRef<number>(undefined);
  const units = resolveUnits(settings.units, navigator.language);
  /** What Enter or Done does with the current drawing. */
  const keep = useRef<() => void>(() => {});
  const imageInput = useRef<HTMLInputElement>(null);

  const addError = (message: string) =>
    setErrors((previous) => (previous.includes(message) ? previous : [...previous, message]));
  const has = (name: KeyName, set: (stored: boolean) => void) => getKey(name).then((key) => set(key !== null), () => set(false));
  const checkKeys = () => Promise.all([has('esri', setHasEsriKey), has('ors', setHasRouteKey)]);

  function play(feature: Feature) {
    stopDrawing();
    setEditing(undefined);
    setSelected(undefined);
    setTour(feature.id);
  }

  function goTo(feature: Feature) {
    if (feature.kind === 'tour') return play(feature);
    if (feature.lookAt) return void globe.current?.lookAt(feature.lookAt);
    const place = extent(feature);
    if (place) void globe.current?.flyTo({ ...place, name: feature.name });
  }

  const failed = (what: string) => (error: unknown) => addError(`${what} ${error instanceof Error ? error.message : String(error)}`);

  function stopDrawing() {
    draw.current?.stop();
    setHint('');
    if (ruler) setProfile(undefined);
    setRuler(undefined);
  }

  function measure(tool: RulerTool) {
    stopDrawing();
    setEditing(undefined);
    setProfile(undefined);
    keep.current = () => draw.current!.finish();
    draw.current!.measure(tool, (state, pointer) => setRuler({ state, pointer }));
  }

  function saveMeasurement() {
    if (!library || !ruler) return;
    const { tool, points, done, via } = ruler.state;
    if (tool === 'route' ? !via : !done) return;
    const flat = (tool === 'circle' ? outline(tool, points).slice(0, -1) : (via?.line ?? points)).map(([lon, lat]) => [lon, lat, 0] as [number, number, number]);
    const geometry: Geometry =
      tool === 'line' || tool === 'path' || tool === 'route' ? { type: 'line', positions: flat, tessellate: true, ...ground } : { type: 'polygon', outer: flat, holes: [], ...ground };
    const name = { line: strings.measuredLine, path: strings.measuredPath, polygon: strings.measuredArea, circle: strings.measuredCircle, route: strings.routeName }[tool];
    stopDrawing();
    void add((doc) => {
      const placemark = edits.createPlacemark(doc, name, geometry);
      // The licence of a route travels with it into the file.
      if (tool === 'route') edits.setProps(placemark, { description: strings.routeCredit });
      return placemark;
    }, library.roots[0]!.id);
  }

  /** New items go into the selection, or into My Places when that cannot take them. */
  const target = () => (selected && library!.editable(selected) ? selected : library!.roots[0]!.id);

  async function add(create: (doc: KmlDocument) => Element, into = target()) {
    const id = await library!.insert(into, create);
    if (!id) return;
    fresh.current = id;
    setSelected(id);
    setEditing(id);
  }

  function cancelEditing() {
    const made = editing && editing === fresh.current ? editing : undefined;
    fresh.current = undefined;
    setEditing(undefined);
    if (!made) return;
    setSelected(undefined);
    void library?.remove(made);
  }

  function newShape(type: 'point' | 'line' | 'polygon') {
    if (!library || !draw.current) return;
    stopDrawing();
    setEditing(undefined);
    setHint(type === 'point' ? strings.drawPoint : strings.drawShape);
    keep.current = () => draw.current!.finish();
    draw.current.start(type, (points) => {
      setHint('');
      const positions = points.map(([lon, lat]) => [lon, lat, 0] as [number, number, number]);
      const geometry: Geometry =
        type === 'point'
          ? { type, position: positions[0]!, ...ground }
          : type === 'line'
            ? { type, positions, tessellate: true, ...ground }
            : { type, outer: positions, holes: [], ...ground };
      const name = type === 'point' ? strings.newPlacemark : type === 'line' ? strings.newPath : strings.newPolygon;
      void add((doc) => edits.createPlacemark(doc, name, geometry));
    });
  }

  async function newOverlay(file: File) {
    stopDrawing();
    const href = library!.addFile(target(), file.name, new Uint8Array(await file.arrayBuffer()));
    if (!href) return;
    const view = globe.current!.viewBounds();
    // Half of what is on screen, around its middle.
    const lon = (view.west + view.east) / 4;
    const lat = (view.south + view.north) / 4;
    const box = { west: lon * 2 - (view.east - view.west) / 4, east: lon * 2 + (view.east - view.west) / 4, south: lat * 2 - (view.north - view.south) / 4, north: lat * 2 + (view.north - view.south) / 4 };
    await add((doc) => edits.createOverlay(doc, strings.newOverlay, href, box));
  }

  function editShape(feature: Feature) {
    const tool = draw.current!;
    stopDrawing();
    setEditing(undefined);
    const { geometry, ground: overlay } = feature;
    if (overlay) {
      tool.editOverlay(overlay, overlay.rotation);
      setHint(strings.dragOverlay);
    } else if (isEditable(geometry)) {
      tool.editShape(geometry);
      setHint(strings.dragShape);
    } else return;
    keep.current = () => {
      const { geometry: shape, box } = tool.result;
      stopDrawing();
      const edges = box && { north: box.north, south: box.south, east: box.east, west: box.west };
      void library!.change(feature.id, { ground: edges }, shape);
    };
  }

  function act(action: Action, id = selected) {
    if (!library || !id) return;
    const found = library.find(id);
    if (!found) return;
    const { feature } = found;
    const save = (promise: Promise<unknown>) => void promise.catch(failed(strings.saveFailed));
    const remove = () => {
      setSelected(undefined);
      setEditing(undefined);
      stopDrawing();
    };
    const show = (promise: Promise<string | undefined>) => void promise.then((made) => made && setSelected(made));
    if (action === 'folder') show(library.addFolder(id, strings.newFolder));
    else if (action === 'save') save(library.save(id));
    else if (action === 'saveAs') save(library.saveAs(id));
    else if (action === 'properties') {
      fresh.current = undefined;
      setEditing(id);
    }
    else if (action === 'copy') void library.copy(id);
    else if (action === 'paste') show(library.paste(id));
    else if (action === 'delete') {
      if (!library.editable(id) || library.roots.includes(feature)) return;
      const yes = () => {
        remove();
        void library.remove(id);
      };
      if (feature.children.length) setQuestion({ text: strings.deleteQuestion, confirm: strings.delete, yes });
      else yes();
    } else {
      const yes = () => {
        remove();
        library.close(id);
      };
      if (library.dirty(id)) setQuestion({ text: strings.discardOne, confirm: strings.discard, yes });
      else yes();
    }
  }

  function chooseMoment(value?: number) {
    momentRef.current = value;
    setMoment(value);
    library?.refresh();
  }

  function chooseTime(value?: string) {
    setTime(value);
    void globe.current?.setTime(value);
  }

  function closeSlider() {
    setSlider(false);
    chooseTime();
    chooseMoment();
  }

  // The time slider offers the dates of what is in the middle of the screen.
  useEffect(() => {
    if (!slider || !ready || ready.viewer.isDestroyed()) return;
    const update = () => setSpot(ready.spot());
    update();
    return ready.viewer.camera.moveEnd.addEventListener(update);
  }, [slider, ready]);

  // Says so when map tiles take more than a moment.
  useEffect(() => {
    if (!ready || ready.viewer.isDestroyed()) return;
    let timer: number | undefined;
    const stop = ready.viewer.scene.globe.tileLoadProgressEvent.addEventListener((waiting: number) => {
      if (waiting) timer ??= window.setTimeout(() => setLoading(true), 500);
      else {
        window.clearTimeout(timer);
        timer = undefined;
        setLoading(false);
      }
    });
    return () => {
      window.clearTimeout(timer);
      stop();
    };
  }, [ready]);

  function toggleFullScreen(on = !full) {
    setFull(on);
    setWindowFullScreen(on);
    // Nothing stays hidden after leaving.
    if (!on) setBare(false);
  }

  useEffect(() => {
    document.documentElement.classList.toggle('bare', bare);
  }, [bare]);

  // The router is asked once for every set of points; a late answer for other points is dropped.
  const waypoints = ruler?.state.tool === 'route' && ruler.state.points.length > 1 ? ruler.state.points : undefined;
  useEffect(() => {
    if (!waypoints || !hasRouteKey) return;
    let wanted = true;
    findRoute(travel, waypoints).then(
      (via) => {
        if (!wanted) return;
        draw.current?.showRoute(waypoints, via);
        if (!showWholeRoute.current) return;
        showWholeRoute.current = false;
        void globe.current?.flyTo(around(via.line, strings.routeName));
      },
      (error: unknown) => {
        if (wanted) addError(`${strings.routeFailed} ${error instanceof Error ? error.message : String(error)}`);
      },
    );
    return () => {
      wanted = false;
    };
  }, [waypoints, travel, hasRouteKey]);

  useEffect(() => {
    showStyle(settings.layout);
  }, [settings.layout]);

  // Keyboard shortcuts read the latest state through this.
  const onKey = useRef<(event: KeyboardEvent) => void>(() => {});
  onKey.current = (event) => {
    // A dialog handles its own keys; Escape there must not also clear what is being measured.
    if ((event.target as HTMLElement).closest('dialog')) return;
    const typing = !!(event.target as HTMLElement).closest('input:not([type=checkbox]), textarea, select');
    const command = event.ctrlKey || event.metaKey;
    const key = event.key.toLowerCase();
    if (draw.current?.active) {
      if (key === 'escape') stopDrawing();
      else if (key === 'enter') keep.current();
      else if (key === 'backspace' && !typing) draw.current.removeLast();
      else return;
    } else if (typing) return;
    else if (isFullScreenKey(event)) toggleFullScreen();
    else if (key === 'h' && !command && !event.altKey) setBare(!bare);
    else if (key === 'escape' && bare) setBare(false);
    else if (key === 'escape' && tour) setTour(undefined);
    else if (key === 'escape' && full && !editing) toggleFullScreen(false);
    else if (key === 'escape') cancelEditing();
    else if (command && key === 'z') void (event.shiftKey ? library?.redo() : library?.undo());
    else if (command && key === 'y') void library?.redo();
    else if (command && key === 's') act('save', selected ?? library?.roots[0]?.id);
    else if (command && key === 'c' && selected) act('copy');
    else if (command && key === 'v' && selected) act('paste');
    else if (key === 'delete' || (key === 'backspace' && event.metaKey)) act('delete');
    else if (key === 'f2') act('properties');
    else return;
    event.preventDefault();
  };
  useEffect(() => {
    const listener = (event: KeyboardEvent) => onKey.current(event);
    window.addEventListener('keydown', listener);
    return () => window.removeEventListener('keydown', listener);
  }, []);

  // Files are opened once the globe stands, so that heights and layer order are right.
  useEffect(() => {
    const current = ready;
    if (!current || current.viewer.isDestroyed()) return;
    const files = new Library(desktopIO, (doc, resolve, enabled, onLod) => new DocumentLayer(current.viewer, doc, resolve, enabled, onLod, () => momentRef.current));
    files.onChange = () => setVersion((v) => v + 1);
    files.view = () => current.viewBounds();
    files.onError = addError;
    current.onPick = (id) => {
      setSelected(id);
      setEditing(undefined);
    };
    const tool = new Draw(current.viewer);
    draw.current = tool;
    current.drawing = () => tool.active;
    const stopped = current.viewer.camera.moveEnd.addEventListener(() => files.viewStopped());
    setLibrary(files);

    // My Places comes first, so that it stands at the top.
    const places = files.openPlaces().catch(failed(strings.placesFailed));
    const closing = getCurrentWindow().onCloseRequested(async (event) => {
      event.preventDefault();
      const quit = async () => {
        await files.flush().catch(failed(strings.saveFailed));
        await getCurrentWindow().destroy();
      };
      if (files.unsaved().length) setQuestion({ text: strings.discardAll, confirm: strings.discard, yes: () => void quit() });
      else await quit();
    });

    const openWaiting = async () => {
      await places;
      const paths = await invoke<string[]>('take_opened');
      if (!paths.length) return;
      setOpening(true);
      for (const path of paths) {
        try {
          const root = await files.open(path);
          if (path === paths[paths.length - 1]) goTo(root);
        } catch (error) {
          addError(`${strings.openFailed} ${path}: ${error instanceof Error ? error.message : String(error)}`);
        }
      }
      setOpening(false);
    };
    const listening = listen('open-files', () => void openWaiting());
    // From the app menu on macOS.
    const settingsAsked = listen('open-settings', () => setDialog(true));
    void listening.then(openWaiting);

    return () => {
      stopped();
      tool.destroy();
      void closing.then((stop) => stop());
      void listening.then((stop) => stop());
      void settingsAsked.then((stop) => stop());
      files.destroy();
    };
  }, [ready]);

  useEffect(() => {
    document.title = APP_NAME;
    let current: Globe;
    try {
      current = new Globe(container.current!, credits.current!, addError, setStatus, settings.layout === 'max');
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

  // The credits take one to three lines; what floats above them moves along.
  useEffect(() => {
    const observer = new ResizeObserver(() => document.documentElement.style.setProperty('--footer', `${footer.current!.offsetHeight}px`));
    observer.observe(footer.current!);
    return () => observer.disconnect();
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

  /** The black and white design, with the altitude dial. */
  const max = settings.layout === 'max';
  const bar = scaleBar(status.scale ?? NaN, 110, units);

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
          onSelect: (feature) => {
            setSelected(feature.id);
            setEditing(undefined);
          },
          onAction: act,
          onMove: (id, to, where) => void library?.move(id, to, where),
          onGo: (feature) => {
            setSelected(feature.id);
            goTo(feature);
          },
          onPlay: play,
        }}
      />
      {/* One bar: whatever is being done opens inside it. The other layouts show each part on its own. */}
      <div className="bar">
        <nav>
          {(
            [
              ['placemark', strings.placemark, () => newShape('point')],
              ['path', strings.path, () => newShape('line')],
              ['polygon', strings.polygon, () => newShape('polygon')],
              ['overlay', strings.overlay, () => imageInput.current!.click()],
            ] as const
          ).map(([icon, label, start]) => (
            <IconButton tip key={icon} icon={icon} label={label} disabled={!library} onClick={start} />
          ))}
          <input
            ref={imageInput}
            type="file"
            accept="image/png,image/jpeg,image/gif,image/webp"
            hidden
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (file) void newOverlay(file).catch(failed(strings.imageFailed));
            }}
          />
          <span className="divider" />
          <IconButton tip icon="undo" label={strings.undo} disabled={!library?.canUndo} onClick={() => void library?.undo()} />
          <IconButton tip icon="redo" label={strings.redo} disabled={!library?.canRedo} onClick={() => void library?.redo()} />
          <span className="divider" />
          <IconButton tip icon="ruler" label={strings.ruler} disabled={!ready} aria-pressed={!!ruler} onClick={() => (ruler ? stopDrawing() : measure('line'))} />
          <IconButton tip icon="time" label={strings.timeSlider} disabled={!ready} aria-pressed={slider} onClick={() => (slider ? closeSlider() : setSlider(true))} />
          <span className="divider" />
          <IconButton tip icon="fullScreen" label={`${strings.fullScreen} (F11)`} onClick={() => toggleFullScreen()} aria-pressed={full} />
          <IconButton tip icon="hide" label={`${strings.hideInterface} (H)`} onClick={() => setBare(true)} />
        </nav>
        {hint && (
          <section className="hint">
            <p>{hint}</p>
            <button className="primary" onClick={() => keep.current()}>{strings.done}</button>
            <button onClick={stopDrawing}>{strings.cancel}</button>
          </section>
        )}
        {tour && ready && library?.find(tour) && (
          <TourBar key={tour} id={tour} globe={ready} library={library} onBalloon={setSelected} onError={addError} onClose={() => setTour(undefined)} />
        )}
        {ruler && (
          <RulerPanel
            ruler={ruler.state}
            pointer={ruler.pointer}
            units={units}
            unitsSetting={settings.units}
            travel={travel}
            hasRouteKey={hasRouteKey}
            nominatimUrl={settings.nominatimUrl}
            onStop={(place) => {
              draw.current?.addStop([place.lon, place.lat]);
              showWholeRoute.current = true;
              // With one stop there is no route yet to show.
              if (!ruler.state.points.length) void globe.current?.flyTo(place);
            }}
            onTravel={setTravel}
            onTool={measure}
            onUnits={(value) => change({ units: value })}
            onSave={saveMeasurement}
            onProfile={() => setProfile(ruler.state.via?.line ?? ruler.state.points)}
            onClose={stopDrawing}
          />
        )}
        {profile && (
          <Profile
            points={profile}
            units={units}
            sample={(points) => globe.current!.groundProfile(points)}
            onHover={(at) => draw.current?.mark(at)}
            onClose={() => setProfile(undefined)}
          />
        )}
        {slider && (
          <TimeSlider
            spot={spot}
            busy={loading}
            hasEsriKey={hasEsriKey}
            time={time}
            onTime={chooseTime}
            range={library?.times()}
            moment={moment}
            onMoment={chooseMoment}
            onLabel={setImageryLabel}
            onError={addError}
            onClose={closeSlider}
          />
        )}
      </div>
      <main>
        <div ref={container} className="globe" />
        {max ? (
          <Altimeter globe={ready} altitude={status.eyeAltitude} heading={status.heading} units={units} />
        ) : (
          <div className="zoom">
            <IconButton tip icon="north" label={`${strings.northUp} (N)`} disabled={!ready} onClick={() => ready?.northUp()} />
            <IconButton tip icon="zoomIn" label={strings.zoomIn} disabled={!ready} onClick={() => ready?.zoom(1)} />
            <IconButton tip icon="zoomOut" label={strings.zoomOut} disabled={!ready} onClick={() => ready?.zoom(-1)} />
          </div>
        )}
        {library?.screens().map((s) => <img key={s.id} className="screen-overlay" alt="" src={s.url} style={screenOverlayStyle(s.screen)} />)}
        <div className="notices">
          {bare && (
            <button className="leave-full" title="H / Esc" onClick={() => setBare(false)}>
              {strings.showInterface}
            </button>
          )}
          {bare && full && (
            <button className="leave-full" title="F11 / F" onClick={() => toggleFullScreen(false)}>
              {strings.leaveFullScreen}
            </button>
          )}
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
              <IconButton icon="close" label={strings.close} onClick={() => setErrors((all) => all.filter((m) => m !== message))} />
            </div>
          ))}
        </div>
        {!ruler && library && editing && library.find(editing) ? (
          <Properties
            key={editing}
            units={units}
            unitsSetting={settings.units}
            onUnits={(value) => change({ units: value })}
            feature={library.find(editing)!.feature}
            style={resolveStyle(library.find(editing)!.doc, library.find(editing)!.feature)}
            onIcon={async (file) => library.addFile(editing, file.name, new Uint8Array(await file.arrayBuffer()))}
            onApply={(changes, geometry) => {
              fresh.current = undefined;
              setEditing(undefined);
              if (Object.keys(changes).length || geometry) void library.change(editing, changes, geometry);
            }}
            onEditShape={library.find(editing)!.feature.ground || isEditable(library.find(editing)!.feature.geometry) ? () => editShape(library.find(editing)!.feature) : undefined}
            onProfile={(() => {
              const shape = library.find(editing)!.feature.geometry;
              if (shape?.type !== 'line') return undefined;
              return () => setProfile(shape.positions.map(([lon, lat]) => [lon, lat]));
            })()}
            onClose={cancelEditing}
          />
        ) : (
          !ruler && library && selected && !hint && <Balloon library={library} id={selected} version={version} onClose={() => setSelected(undefined)} />
        )}
      </main>
      <footer ref={footer}>
        {bar && (
          <div className="scale" role="img" aria-label={`${strings.scale}: ${bar.label}`}>
            <span style={{ width: bar.pixels }} />
            <b>{bar.label}</b>
          </div>
        )}
        <div className="readout">
          {/* The altimeter shows it otherwise. */}
          {(bare || !max) && (
            <span className="eye-altitude">
              {strings.eyeAltitude} <b>{formatAltitude(status.eyeAltitude, units)}</b>
            </span>
          )}
          {status.lat !== undefined && <b className="coords">{formatLatLon(status.lat, status.lon!)}</b>}
          {status.elevation !== undefined && (
            <span>
              {strings.elevation} <b>{formatHeight(status.elevation, units)}</b>
            </span>
          )}
          {imageryLabel && <span>{imageryLabel}</span>}
          {loading && <span aria-live="polite">{strings.loadingMap}</span>}
        </div>
        <div ref={credits} className="credits" />
      </footer>
      {question && <Ask question={question} onClose={() => setQuestion(undefined)} />}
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
