import { useState, type ComponentProps, type ReactNode } from 'react';
import { APP_NAME } from '../config';
import { parseCoordinates, formatLatLon } from '../geo/coords';
import { openLink } from '../native';
import type { Place } from '../search/results';
import { searchNetherlands, searchWorld } from '../search/search';
import type { Settings } from '../settings';
import { strings } from '../strings';
import { Places } from './Places';

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details open>
      <summary>{title}</summary>
      {children}
    </details>
  );
}

interface Group {
  title: string;
  places: Place[];
}

function Search({ settings, onGo }: { settings: Settings; onGo: (place: Place) => void }) {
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
    <Panel title={strings.search}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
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
              <button key={i} className="result" onClick={() => go(place)}>
                {place.name}
              </button>
            ))}
          </div>
        ))}
      {selected && (
        <button onClick={() => openLink(`https://www.google.com/maps/search/?api=1&query=${selected.lat},${selected.lon}`)}>
          {strings.openInMaps}
        </button>
      )}
    </Panel>
  );
}

function Layers({ settings, hasEsriKey, change }: { settings: Settings; hasEsriKey: boolean; change: (patch: Partial<Settings>) => void }) {
  const toggle = (key: 'showPhotos' | 'showBuildings' | 'showTerrain', label: string, disabled = false) => (
    <label>
      <input type="checkbox" checked={settings[key] && !disabled} disabled={disabled} onChange={(e) => change({ [key]: e.target.checked })} />
      {label}
    </label>
  );
  return (
    <Panel title={strings.layers}>
      {toggle('showPhotos', strings.photos)}
      {toggle('showBuildings', strings.buildings, !settings.showTerrain)}
      {toggle('showTerrain', strings.terrain)}
      {!settings.showTerrain && <p>{strings.buildingsNeedTerrain}</p>}
      <h4>{strings.worldImagery}</h4>
      <label>
        <input type="radio" name="world" checked={settings.worldImagery === 'eox' || !hasEsriKey} onChange={() => change({ worldImagery: 'eox' })} />
        {strings.eox}
      </label>
      <label>
        <input type="radio" name="world" checked={settings.worldImagery === 'esri' && hasEsriKey} disabled={!hasEsriKey} onChange={() => change({ worldImagery: 'esri' })} />
        {strings.esri}
      </label>
      {!hasEsriKey && <p>{strings.needsEsriKey}</p>}
    </Panel>
  );
}

export function Sidebar(props: {
  settings: Settings;
  hasEsriKey: boolean;
  change: (patch: Partial<Settings>) => void;
  onGo: (place: Place) => void;
  onSettings: () => void;
  places: ComponentProps<typeof Places>;
}) {
  return (
    <aside>
      <picture>
        <source media="(prefers-color-scheme: dark)" srcSet="/logo-dark.png" />
        <img className="brand" src="/logo-light.png" alt={APP_NAME} />
      </picture>
      <Search settings={props.settings} onGo={props.onGo} />
      <Places {...props.places} />
      <Layers settings={props.settings} hasEsriKey={props.hasEsriKey} change={props.change} />
      <button className="settings-button" onClick={props.onSettings}>
        {strings.settings}
      </button>
    </aside>
  );
}
