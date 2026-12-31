import { useRef, useState, type CSSProperties } from 'react';
import type { Feature, KmlDocument } from '../kml/model';
import { resolveStyle } from '../kml/styles';
import { css } from '../render/pin';
import { checkState } from '../kml/tree';
import type { Library } from '../library/library';
import { ancestors, visibleRows } from '../library/rows';
import { strings } from '../strings';
import { IconButton } from './IconButton';
import { Icon, type IconName } from './icons';

const ROW = 30;
const LABELS = { folder: strings.newFolder, save: strings.saveFile, saveAs: strings.saveAs, properties: strings.properties, copy: strings.copy, paste: strings.paste, delete: strings.delete };
const ACTION_ICONS = { folder: 'newFolder', save: 'save', saveAs: 'saveAs', properties: 'properties', copy: 'copy', paste: 'paste', delete: 'delete' } as const;
const KINDS: Partial<Record<Feature['kind'], IconName>> = {
  document: 'file',
  folder: 'folder',
  groundOverlay: 'overlay',
  screenOverlay: 'screen',
  networkLink: 'link',
  tour: 'tour',
};

const icon = (feature: Feature): IconName => {
  if (feature.kind !== 'placemark') return KINDS[feature.kind] ?? 'unknown';
  const type = feature.geometry?.type;
  return type === 'line' || type === 'track' ? 'path' : type === 'polygon' ? 'polygon' : type === 'multi' ? 'multi' : 'placemark';
};

/** The colour an item has on the globe, so that the list shows it too; none for what has no colour of its own. */
function colourOf(doc: KmlDocument | undefined, feature: Feature): string | undefined {
  const type = feature.geometry?.type;
  if (!doc || !type) return undefined;
  const style = resolveStyle(doc, feature);
  const colour = type === 'line' || type === 'track' ? style.line.color : type === 'polygon' ? (style.poly.fill ? style.poly.color : style.line.color) : style.icon.color;
  // White is the default and means nothing here; a pin without a colour is gold.
  if (colour.slice(0, 3).every((v) => v === 255)) return type === 'point' && !style.icon.href ? '#d9a441' : undefined;
  return css([colour[0], colour[1], colour[2], 255]);
}

/** Shows or hides an item; a folder of which only part is shown has its own sign. */
function Eye({ feature, onChange }: { feature: Feature; onChange: (visible: boolean) => void }) {
  const state = checkState(feature);
  return (
    <button type="button" className="eye" role="checkbox" aria-checked={state === 'mixed' ? 'mixed' : state === 'on'} aria-label={feature.name || strings.unnamed} onClick={() => onChange(state !== 'on')}>
      <Icon name={state === 'mixed' ? 'partly' : state === 'on' ? 'visible' : 'hidden'} />
    </button>
  );
}

export type Action = 'folder' | 'save' | 'saveAs' | 'properties' | 'copy' | 'paste' | 'delete' | 'close';

/** Where a row dragged to this height over another row would land. */
function dropAt(y: number, row: DOMRect, container: boolean): 'into' | 'before' | 'after' {
  const part = (y - row.top) / row.height;
  if (container && part > 0.25 && part < 0.75) return 'into';
  return part < 0.5 ? 'before' : 'after';
}

export function Places(props: {
  library: Library | undefined;
  selected?: string;
  onOpen: () => void;
  onSelect: (feature: Feature) => void;
  onGo: (feature: Feature) => void;
  onAction: (action: Action, id?: string) => void;
  onMove: (id: string, target: string, where: 'into' | 'before' | 'after') => void;
  onPlay: (feature: Feature) => void;
  /** Where the panel can be put away. */
  onCollapse?: () => void;
}) {
  const { library } = props;
  const [open, setOpen] = useState(() => new Set<string>());
  const seen = useRef(new Set<string>());
  const [scroll, setScroll] = useState(0);
  const [drop, setDrop] = useState<{ id: string; where: 'into' | 'before' | 'after' }>();
  const drag = useRef<{ id: string; y: number; moved: boolean }>(undefined);

  // Pointer events, not HTML drag and drop: the window takes those for dropped files.
  const over = (x: number, y: number) => {
    const row = document.elementFromPoint(x, y)?.closest<HTMLElement>('.row');
    const id = row?.dataset.id;
    if (!row || !id || id === drag.current?.id) return undefined;
    return { id, where: dropAt(y, row.getBoundingClientRect(), row.dataset.container === 'true') };
  };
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
  // What gets selected (also new or pasted items) is brought into view.
  const revealed = useRef<string>(undefined);
  if (props.selected && props.selected !== revealed.current) {
    const above = ancestors(roots, props.selected);
    if (above) {
      revealed.current = props.selected;
      fresh.push(...above.filter((id) => !open.has(id)));
    }
  }
  if (fresh.length) setOpen(new Set([...open, ...fresh]));

  const rows = visibleRows(roots, open);
  // An id starts with the number of its file.
  const docs = new Map(roots.map((root) => [root.id.split('-')[0], library!.find(root.id)?.doc]));
  const first = Math.max(0, Math.min(Math.floor(scroll / ROW) - 5, rows.length - 40));
  const toggle = (id: string) => {
    const next = new Set(open);
    if (!next.delete(id)) next.add(id);
    setOpen(next);
  };

  const action = (name: keyof typeof LABELS) => (
    <IconButton
      key={name}
      icon={ACTION_ICONS[name]}
      label={LABELS[name]}
      disabled={!props.selected || (name === 'paste' && !library?.canPaste) || (!['save', 'saveAs', 'copy'].includes(name) && !library?.editable(props.selected))}
      onClick={() => props.onAction(name, props.selected)}
    />
  );

  return (
    <section className="places">
      <header className="panel-head">
        <h2>{strings.places}</h2>
        <IconButton icon="open" label={strings.open} onClick={props.onOpen} />
        {action('folder')}
        {action('save')}
        {props.onCollapse && <IconButton icon="collapse" label={strings.hidePanel} onClick={props.onCollapse} />}
      </header>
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
                <div
                  key={feature.id}
                  data-id={feature.id}
                  data-container={feature.kind === 'folder' || feature.kind === 'document'}
                  className={`row${feature.id === props.selected ? ' selected' : ''}${drop?.id === feature.id ? ` drop-${drop.where}` : ''}`}
                  style={{ paddingLeft: depth * 16, '--own': colourOf(docs.get(feature.id.split('-')[0]), feature) } as CSSProperties}
                >
                  <button className="twisty" aria-label={strings.expand} style={{ visibility: feature.children.length && !feature.hideChildren ? 'visible' : 'hidden' }} onClick={() => toggle(feature.id)}>
                    <Icon name={open.has(feature.id) ? 'opened' : 'closed'} />
                  </button>
                  <button
                    className="name"
                    title={feature.snippet ?? feature.name}
                    onClick={() => props.onSelect(feature)}
                    onDoubleClick={() => props.onGo(feature)}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      props.onSelect(feature);
                      if (library!.editable(feature.id)) props.onAction('properties', feature.id);
                    }}
                    onPointerDown={(e) => {
                      if (e.button !== 0 || roots.includes(feature)) return;
                      drag.current = { id: feature.id, y: e.clientY, moved: false };
                      e.currentTarget.setPointerCapture(e.pointerId);
                    }}
                    onPointerMove={(e) => {
                      const held = drag.current;
                      if (!held) return;
                      held.moved ||= Math.abs(e.clientY - held.y) > 5;
                      if (held.moved) setDrop(over(e.clientX, e.clientY));
                    }}
                    onPointerUp={(e) => {
                      const held = drag.current;
                      drag.current = undefined;
                      setDrop(undefined);
                      const target = held?.moved && over(e.clientX, e.clientY);
                      if (held && target) props.onMove(held.id, target.id, target.where);
                    }}
                  >
                    <Icon name={icon(feature)} />
                    <span className="text">{feature.name || strings.unnamed}</span>
                    {roots.includes(feature) && library!.dirty(feature.id) && feature !== roots[0] && <em> ({strings.unsavedMark})</em>}
                  </button>
                  {feature.kind === 'tour' && <IconButton icon="play" label={strings.playTour} onClick={() => props.onPlay(feature)} />}
                  {roots.indexOf(feature) > 0 && <IconButton icon="close" label={strings.closeFile} onClick={() => props.onAction('close', feature.id)} />}
                  <Eye feature={feature} onChange={(visible) => library!.setVisible(feature.id, visible)} />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
      <div className={`actions${props.selected ? '' : ' idle'}`}>{(['properties', 'copy', 'paste', 'saveAs', 'delete'] as const).map(action)}</div>
    </section>
  );
}
