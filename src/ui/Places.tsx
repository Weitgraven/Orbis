import { useEffect, useRef, useState } from 'react';
import type { Feature } from '../kml/model';
import { checkState } from '../kml/tree';
import type { Library } from '../library/library';
import { visibleRows } from '../library/rows';
import { strings } from '../strings';

const ROW = 22;
const ICONS: Partial<Record<Feature['kind'], string>> = {
  document: '🗎',
  folder: '📁',
  groundOverlay: '▦',
  screenOverlay: '▣',
  networkLink: '🔗',
  unsupported: '?',
};

const icon = (feature: Feature) => {
  if (feature.kind !== 'placemark') return ICONS[feature.kind] ?? '';
  const type = feature.geometry?.type;
  return type === 'line' || type === 'track' ? '〰' : type === 'polygon' ? '⬠' : type === 'multi' ? '❖' : '📍';
};

function Check({ feature, onChange }: { feature: Feature; onChange: (visible: boolean) => void }) {
  const box = useRef<HTMLInputElement>(null);
  const state = checkState(feature);
  useEffect(() => {
    box.current!.indeterminate = state === 'mixed';
  }, [state]);
  return <input ref={box} type="checkbox" aria-label={feature.name} checked={state === 'on'} onChange={() => onChange(state !== 'on')} />;
}

export function Places(props: {
  library: Library | undefined;
  selected?: string;
  onOpen: () => void;
  onSelect: (feature: Feature) => void;
  onGo: (feature: Feature) => void;
}) {
  const { library } = props;
  const [open, setOpen] = useState(() => new Set<string>());
  const seen = useRef(new Set<string>());
  const [scroll, setScroll] = useState(0);
  const roots = library?.roots ?? [];

  // Folders the file marks as open start open.
  const fresh: string[] = [];
  const look = (feature: Feature) => {
    if (seen.current.has(feature.id)) return;
    seen.current.add(feature.id);
    if (feature.open) fresh.push(feature.id);
    feature.children.forEach(look);
  };
  const walkOpen = (feature: Feature) => {
    look(feature);
    if (open.has(feature.id)) feature.children.forEach(walkOpen);
  };
  roots.forEach(walkOpen);
  if (fresh.length) setOpen(new Set([...open, ...fresh]));

  const rows = visibleRows(roots, open);
  const first = Math.max(0, Math.min(Math.floor(scroll / ROW) - 5, rows.length - 40));
  const toggle = (id: string) => {
    const next = new Set(open);
    if (!next.delete(id)) next.add(id);
    setOpen(next);
  };

  return (
    <details open className="places">
      <summary>{strings.places}</summary>
      <button onClick={props.onOpen}>{strings.open}</button>
      {!rows.length && <p>{strings.placesEmpty}</p>}
      {roots.map((root) => {
        const problems = library!.problems(root.id);
        return (
          problems.length > 0 && (
            <p key={root.id} className="problems">
              {root.name}: {strings.notShown} {problems.slice(0, 5).join(', ')}
              {problems.length > 5 && ` (+${problems.length - 5})`}
            </p>
          )
        );
      })}
      {rows.length > 0 && (
        <div className="tree" onScroll={(e) => setScroll(e.currentTarget.scrollTop)}>
          <div style={{ height: rows.length * ROW }}>
            <div style={{ transform: `translateY(${first * ROW}px)` }}>
              {rows.slice(first, first + 60).map(({ feature, depth }) => (
                <div key={feature.id} className={feature.id === props.selected ? 'row selected' : 'row'} style={{ paddingLeft: depth * 14 }}>
                  <button className="twisty" aria-label={strings.expand} style={{ visibility: feature.children.length ? 'visible' : 'hidden' }} onClick={() => toggle(feature.id)}>
                    {open.has(feature.id) ? '▾' : '▸'}
                  </button>
                  <Check feature={feature} onChange={(visible) => library!.setVisible(feature.id, visible)} />
                  <button className="name" title={feature.snippet ?? feature.name} onClick={() => props.onSelect(feature)} onDoubleClick={() => props.onGo(feature)}>
                    <span aria-hidden>{icon(feature)}</span> {feature.name || strings.unnamed}
                  </button>
                  {roots.includes(feature) && (
                    <button aria-label={strings.close} title={strings.closeFile} onClick={() => library!.close(feature.id)}>
                      ×
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </details>
  );
}
