import { formatLength, length, type Units, type UnitsSetting } from '../geo/measure';
import { UnitsSelect } from './UnitsSelect';
import { useRef, useState, type ReactNode } from 'react';
import type { Props } from '../kml/edit';
import type { AltitudeMode, Feature, FullStyle, Geometry, Rgba } from '../kml/model';
import { dataUrlBytes, drawMarker, markerFile, markerOf, MARKERS, type Marker } from '../render/markers';
import { strings } from '../strings';
import { movable } from './movable';
import { PanelHead } from './PanelHead';

const hex = (c: Rgba) => `#${c.slice(0, 3).map((v) => v.toString(16).padStart(2, '0')).join('')}`;
let pictures: string[] | undefined;
/** White bodies: the icon colour tints them, here and in other programs. */
const markerPictures = () => (pictures ??= MARKERS.map((m) => drawMarker(m, '#ffffff')));
const GOLD: Rgba = [217, 164, 65, 255];

const rgba = (value: string, alpha: number): Rgba => [1, 3, 5].map((i) => parseInt(value.slice(i, i + 2), 16)).concat(alpha) as Rgba;

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  );
}

/** Edits one feature. Only what was changed is written, so shared styles stay shared. */
export function Properties(props: {
  feature: Feature;
  style: FullStyle;
  onIcon: (file: File) => Promise<string | undefined>;
  onApply: (changes: Props, geometry?: Geometry) => void;
  onEditShape?: () => void;
  /** For paths. */
  onProfile?: () => void;
  units: Units;
  unitsSetting: UnitsSetting;
  onUnits: (units: UnitsSetting) => void;
  onClose: () => void;
}) {
  const { feature, style } = props;
  const geometry = feature.geometry;
  const changed = useRef<Props>({});
  const [shape, setShape] = useState(geometry);
  const [shapeChanged, setShapeChanged] = useState(false);
  const [error, setError] = useState('');
  const [marker, setMarker] = useState(() => markerOf(style.icon.href));
  /** Chosen here; its picture is stored only on OK. */
  const picked = useRef<Marker>(undefined);

  const set = (patch: Props) => (changed.current = { ...changed.current, ...patch });
  const setStyle = <K extends 'icon' | 'label' | 'line' | 'poly'>(part: K, patch: object) =>
    set({ style: { ...changed.current.style, [part]: { ...changed.current.style?.[part], ...patch } } });
  const reshape = (next: Geometry) => {
    setShape(next);
    setShapeChanged(true);
  };

  const colour = (part: 'icon' | 'label' | 'line' | 'poly', label: string) => {
    const current = style[part].color;
    const picked = () => changed.current.style?.[part]?.color ?? current;
    return (
      <Field label={label}>
        <span className="colour">
          <input type="color" aria-label={label} defaultValue={hex(current)} onChange={(e) => setStyle(part, { color: rgba(e.target.value, picked()[3]) })} />
          <input type="range" aria-label={`${label}: ${strings.opacity}`} title={strings.opacity} min={0} max={255} defaultValue={current[3]} onChange={(e) => setStyle(part, { color: rgba(hex(picked()), Number(e.target.value)) })} />
        </span>
      </Field>
    );
  };
  const number = (label: string, value: number, onValue: (v: number) => void, step = 'any') => (
    <Field label={label}>
      <input type="number" step={step} defaultValue={value} onChange={(e) => Number.isFinite(e.target.valueAsNumber) && onValue(e.target.valueAsNumber)} />
    </Field>
  );
  const check = (label: string, value: boolean, onValue: (v: boolean) => void) => (
    <label>
      <input type="checkbox" defaultChecked={value} onChange={(e) => onValue(e.target.checked)} />
      {label}
    </label>
  );

  const kind = shape?.type;
  const hasIcon = kind === 'point';
  const hasLine = kind === 'line' || kind === 'polygon';

  async function apply() {
    const chosen = picked.current;
    if (chosen) {
      const picture = dataUrlBytes(markerPictures()[MARKERS.indexOf(chosen)]!);
      const href = await props.onIcon(new File([picture], markerFile(chosen.name), { type: 'image/png' }));
      if (!href) return setError(strings.imageFailed);
      setStyle('icon', { href, hotSpot: chosen.hotSpot });
      // Without a colour of its own a marker would be white.
      const color = changed.current.style?.icon?.color ?? style.icon.color;
      if (color.every((v) => v === 255)) setStyle('icon', { color: GOLD });
    }
    props.onApply(changed.current, shapeChanged ? shape : undefined);
  }

  return (
    <form
      className="balloon properties"
      {...movable('properties')}
      // The cursor starts in the name field, where the window's own shortcuts stay out of the way.
      onKeyDown={(event) => event.key === 'Escape' && props.onClose()}
      onSubmit={(event) => {
        event.preventDefault();
        void apply();
      }}
    >
      <PanelHead title={strings.properties} onClose={props.onClose} />
      <div className="balloon-body">
        <Field label={strings.nameField}>
          <input autoFocus defaultValue={feature.name} onChange={(e) => set({ name: e.target.value })} />
        </Field>
        <Field label={strings.descriptionField}>
          <textarea rows={5} defaultValue={feature.description} onChange={(e) => set({ description: e.target.value })} />
        </Field>

        {shape && shape.type !== 'multi' && shape.type !== 'track' && (
          <>
            {shape.type === 'point' && (
              <>
                {number(strings.latitude, shape.position[1], (v) => reshape({ ...shape, position: [shape.position[0], v, shape.position[2]] }))}
                {number(strings.longitude, shape.position[0], (v) => reshape({ ...shape, position: [v, shape.position[1], shape.position[2]] }))}
              </>
            )}
            <Field label={strings.altitudeMode}>
              <select value={shape.altitudeMode} onChange={(e) => reshape({ ...shape, altitudeMode: e.target.value as AltitudeMode })}>
                <option value="clampToGround">{strings.clampToGround}</option>
                <option value="relativeToGround">{strings.relativeToGround}</option>
                <option value="absolute">{strings.absolute}</option>
              </select>
            </Field>
            {shape.altitudeMode !== 'clampToGround' && (
              <>
                {number(strings.altitude, (shape.type === 'point' ? shape.position : shape.type === 'line' ? shape.positions[0]! : shape.outer[0]!)[2], (v) => {
                  const lift = (p: [number, number, number]): [number, number, number] => [p[0], p[1], v];
                  if (shape.type === 'point') reshape({ ...shape, position: lift(shape.position) });
                  else if (shape.type === 'line') reshape({ ...shape, positions: shape.positions.map(lift) });
                  else reshape({ ...shape, outer: shape.outer.map(lift), holes: shape.holes.map((h) => h.map(lift)) });
                })}
                {check(strings.extrude, shape.extrude, (v) => reshape({ ...shape, extrude: v }))}
              </>
            )}
            {shape?.type === 'line' && (
              <>
                <div className="field">
                  <span>{strings.length}</span>
                  <output>{formatLength(length(shape.positions.map(([lon, lat]) => [lon, lat])), props.units)}</output>
                </div>
                <UnitsSelect value={props.unitsSetting} onChange={props.onUnits} />
              </>
            )}
            {props.onEditShape && (
              <button type="button" onClick={props.onEditShape}>
                {strings.editShape}
              </button>
            )}
          </>
        )}

        {hasIcon && (
          <>
            <div className="field">
              <span>{strings.marker}</span>
              <div className="markers">
                {MARKERS.map((m, i) => (
                  <button
                    key={m.name}
                    type="button"
                    aria-label={strings.markers[m.name]}
                    title={strings.markers[m.name]}
                    aria-pressed={marker === m.name}
                    onClick={() => {
                      picked.current = m;
                      setMarker(m.name);
                    }}
                  >
                    <img alt="" src={markerPictures()[i]} />
                  </button>
                ))}
              </div>
            </div>
            <p className="muted">{strings.markerNote}</p>
            {colour('icon', strings.iconColour)}
            {number(strings.iconScale, style.icon.scale, (v) => setStyle('icon', { scale: v }), '0.1')}
            <Field label={strings.iconImage}>
              <input
                type="file"
                accept="image/png,image/jpeg,image/gif,image/webp"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  picked.current = undefined;
                  setMarker(undefined);
                  void props.onIcon(file).then((href) => (href ? setStyle('icon', { href }) : setError(strings.imageFailed)));
                }}
              />
            </Field>
          </>
        )}
        {shape && number(strings.labelScale, style.label.scale, (v) => setStyle('label', { scale: v }), '0.1')}
        {hasLine && (
          <>
            {colour('line', strings.lineColour)}
            {number(strings.lineWidth, style.line.width, (v) => setStyle('line', { width: v }), '0.5')}
          </>
        )}
        {kind === 'polygon' && (
          <>
            {colour('poly', strings.fillColour)}
            {check(strings.fill, style.poly.fill, (v) => setStyle('poly', { fill: v }))}
            {check(strings.outline, style.poly.outline, (v) => setStyle('poly', { outline: v }))}
          </>
        )}

        {feature.ground && (
          <>
            {(['north', 'south', 'east', 'west', 'rotation'] as const).map((key) => (
              <div key={key}>{number(strings[key], feature.ground![key], (v) => set({ ground: { ...changed.current.ground, [key]: v } }))}</div>
            ))}
            <Field label={strings.opacity}>
              <input type="range" min={0} max={1} step={0.05} defaultValue={feature.ground.color[3] / 255} onChange={(e) => set({ ground: { ...changed.current.ground, opacity: Number(e.target.value) } })} />
            </Field>
            {props.onEditShape && (
              <button type="button" onClick={props.onEditShape}>
                {strings.editShape}
              </button>
            )}
          </>
        )}
        {error && <p className="error">{error}</p>}
      </div>
      <div className="buttons">
        {props.onProfile && (
          <button type="button" onClick={props.onProfile}>
            {strings.profile}
          </button>
        )}
        <button type="button" onClick={props.onClose}>
          {strings.cancel}
        </button>
        <button type="submit" className="primary">
          {strings.apply}
        </button>
      </div>
    </form>
  );
}
