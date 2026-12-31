import { useState, type ComponentProps } from 'react';
import { APP_NAME } from '../config';
import { parseCoordinates, formatLatLon } from '../geo/coords';
import { openLink } from '../native';
import type { Place } from '../search/results';
import { searchNetherlands, searchWorld } from '../search/search';
import type { Settings } from '../settings';
import { strings } from '../strings';
import { IconButton } from './IconButton';
import { Icon, type IconName } from './icons';
import { movable } from './movable';
import { Places } from './Places';

interface Group {
  title: string;
  places: Place[];
}

function Search({ settings, mark, onGo }: { settings: Settings; mark: boolean; onGo: (place: Place) => void }) {
  const [query, setQuery] = useState('');
  const [groups, setGroups] = useState<Group[]>();
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState<Place>();

  const go = (place: Place) => {
    setSelected(place);
    onGo(place);
  };

  async function submit() {
    const text = query.trim();
    if (!text || busy) return;
    setProblem('');
    setGroups(undefined);
    const point = parseCoordinates(text);
    if (point) return go({ ...point, name: formatLatLon(point.lat, point.lon), range: 1500 });
    setBusy(true);
    const results = await Promise.allSettled([searchNetherlands(text), searchWorld(text, settings.nominatimUrl)]);
    setBusy(false);
    setGroups(
      results.map((result, i) => ({
        title: i === 0 ? strings.inNetherlands : strings.world,
        places: result.status === 'fulfilled' ? result.value : [],
      })),
    );
    const failed = results.flatMap((r) => (r.status === 'rejected' ? [String(r.reason)] : []));
    if (failed.length) setProblem(`${strings.searchFailed} ${failed.join('; ')}`);
  }

  return (
    <section className="search">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        {/* The stylesheet shows the mark or the magnifying glass. */}
        {mark && <img className="mark" src="/favicon.png" alt={APP_NAME} />}
        <Icon name="search" />
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={strings.searchHint} aria-label={strings.search} />
      </form>
      {busy && <p>{strings.searching}</p>}
      {problem && <p className="error">{problem}</p>}
      {groups?.every((g) => g.places.length === 0) && <p>{strings.noResults}</p>}
      {groups
        ?.filter((g) => g.places.length > 0)
        .map((group) => (
          <div key={group.title}>
            <h4>{group.title}</h4>
            {group.places.map((place, i) => (
              <button key={i} className="result" title={place.name} onClick={() => go(place)}>
                <Icon name="placemark" />
                <span>{place.name}</span>
              </button>
            ))}
          </div>
        ))}
      {selected && (
        <button className="in-maps" onClick={() => openLink(`https://www.google.com/maps/search/?api=1&query=${selected.lat},${selected.lon}`)}>
          {strings.openInMaps}
        </button>
      )}
    </section>
  );
}

function Layers({ settings, hasEsriKey, change }: { settings: Settings; hasEsriKey: boolean; change: (patch: Partial<Settings>) => void }) {
  const toggle = (icon: IconName, key: 'showPhotos' | 'showNames' | 'showBuildings' | 'showTerrain', label: string, disabled = false) => (
    <label className="layer">
      <Icon name={icon} />
      <span>{label}</span>
      <input type="checkbox" role="switch" checked={settings[key] && !disabled} disabled={disabled} onChange={(e) => change({ [key]: e.target.checked })} />
    </label>
  );
  const esri = settings.worldImagery === 'esri' && hasEsriKey;
  return (
    <section className="layers">
      <header className="panel-head">
        <h2>{strings.layers}</h2>
      </header>
      {toggle('photos', 'showPhotos', strings.photos)}
      {toggle('names', 'showNames', strings.names)}
      {toggle('buildings', 'showBuildings', strings.buildings, !settings.showTerrain)}
      {toggle('terrain', 'showTerrain', strings.terrain)}
      {!settings.showTerrain && <p className="muted">{strings.buildingsNeedTerrain}</p>}
      <p className="muted">{strings.worldImagery}</p>
      <div className="segments">
        <button aria-pressed={!esri} onClick={() => change({ worldImagery: 'eox' })}>
          {strings.eox}
        </button>
        <button aria-pressed={esri} disabled={!hasEsriKey} onClick={() => change({ worldImagery: 'esri' })}>
          {strings.esri}
        </button>
      </div>
      {!hasEsriKey && <p className="muted">{strings.needsEsriKey}</p>}
    </section>
  );
}

type Section = 'search' | 'places' | 'layers';

/** Search, places and layers, as floating panels or behind a rail of icons. */
export function Sidebar(props: {
  settings: Settings;
  hasEsriKey: boolean;
  change: (patch: Partial<Settings>) => void;
  onGo: (place: Place) => void;
  onSettings: () => void;
  places: ComponentProps<typeof Places>;
}) {
  const rail = props.settings.layout === 'rail';
  /** The rail shows one panel, or none. */
  const [section, setSection] = useState<Section | undefined>('places');
  const [collapsed, setCollapsed] = useState(false);
  const [layersOpen, setLayersOpen] = useState(false);
  const layers = <Layers settings={props.settings} hasEsriKey={props.hasEsriKey} change={props.change} />;
  const tab = (name: Section, label: string) => (
    <IconButton tip icon={name} label={label} aria-pressed={section === name} onClick={() => setSection(section === name ? undefined : name)} />
  );

  return (
    <>
      {rail && (
        <div className="rail">
          <img src="/favicon.png" alt={APP_NAME} />
          {tab('search', strings.search)}
          {tab('places', strings.places)}
          {tab('layers', strings.layers)}
          <IconButton tip className="last" icon="settings" label={strings.settings} onClick={props.onSettings} />
        </div>
      )}
      {!rail && (
        <div className="corner">
          <IconButton tip icon="layers" label={strings.layers} aria-pressed={layersOpen} onClick={() => setLayersOpen(!layersOpen)} />
          <IconButton tip icon="settings" label={strings.settings} onClick={props.onSettings} />
        </div>
      )}
      {!rail && collapsed && (
        <div className="reopen">
          <IconButton tip icon="places" label={strings.showPanel} onClick={() => setCollapsed(false)} />
        </div>
      )}
      {/* Search and places stay mounted when hidden: they keep their results and open folders. */}
      <aside hidden={rail ? !section : collapsed}>
        {!rail && (
          <picture className="brand">
            <source media="(prefers-color-scheme: dark)" srcSet="/logo-dark.png" />
            <img src="/logo-light.png" alt={APP_NAME} />
          </picture>
        )}
        <div hidden={rail && section !== 'search'}>
          <Search settings={props.settings} mark={!rail} onGo={props.onGo} />
        </div>
        <div className="places-panel" hidden={rail && section !== 'places'}>
          <Places {...props.places} onCollapse={rail ? undefined : () => setCollapsed(true)} />
        </div>
        {rail && section === 'layers' && layers}
      </aside>
      {!rail && layersOpen && <div className="layers-card" {...movable('layers')}>{layers}</div>}
    </>
  );
}
