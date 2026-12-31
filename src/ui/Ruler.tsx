import { results, shownPoints, type Ruler, type RulerTool } from '../draw/ruler';
import { formatArea, formatLength, type LonLat, type Units, type UnitsSetting } from '../geo/measure';
import { UnitsSelect } from './UnitsSelect';
import { strings } from '../strings';
import { IconButton } from './IconButton';
import { movable } from './movable';
const TOOLS: [RulerTool, string][] = [
  ['line', strings.line],
  ['path', strings.path],
  ['polygon', strings.polygon],
  ['circle', strings.circle],
];
const HELP = { line: strings.rulerTwoPoints, path: strings.rulerMany, polygon: strings.rulerMany, circle: strings.rulerCircle };

export function RulerPanel(props: {
  ruler: Ruler;
  pointer?: LonLat;
  units: Units;
  unitsSetting: UnitsSetting;
  onTool: (tool: RulerTool) => void;
  onUnits: (units: UnitsSetting) => void;
  onSave: () => void;
  onProfile: () => void;
  onClose: () => void;
}) {
  const { ruler, units } = props;
  const r = results(ruler.tool, shownPoints(ruler, props.pointer));
  const rows: [string, string | undefined][] = [
    [strings.length, r.length === undefined ? undefined : formatLength(r.length, units)],
    [strings.heading, r.bearing === undefined ? undefined : `${r.bearing.toFixed(1)}°`],
    [strings.radius, r.radius === undefined ? undefined : formatLength(r.radius, units)],
    [ruler.tool === 'circle' ? strings.circumference : strings.perimeter, r.perimeter === undefined ? undefined : formatLength(r.perimeter, units)],
    [strings.area, r.area === undefined || !r.area ? undefined : formatArea(r.area, units)],
  ];
  return (
    <section className="ruler" aria-label={strings.ruler} {...movable('ruler')}>
      <header>
        <div className="segments">
          {TOOLS.map(([tool, label]) => (
            <button key={tool} aria-pressed={tool === ruler.tool} onClick={() => props.onTool(tool)}>
              {label}
            </button>
          ))}
        </div>
        <IconButton icon="close" label={strings.close} onClick={props.onClose} />
      </header>
      {rows.some(([, value]) => value !== undefined) && (
        <dl>
          {rows.map(
            ([label, value]) =>
              value !== undefined && (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ),
          )}
        </dl>
      )}
      {!ruler.done && <p className="help">{HELP[ruler.tool]}</p>}
      <div className="buttons">
        <button className="primary" disabled={!ruler.done} onClick={props.onSave}>
          {strings.saveToPlaces}
        </button>
        {(ruler.tool === 'line' || ruler.tool === 'path') && (
          <button disabled={!ruler.done} onClick={props.onProfile}>
            {strings.profile}
          </button>
        )}
        <button disabled={!ruler.points.length} onClick={() => props.onTool(ruler.tool)}>
          {strings.clear}
        </button>
        <UnitsSelect value={props.unitsSetting} onChange={props.onUnits} />
      </div>
    </section>
  );
}
