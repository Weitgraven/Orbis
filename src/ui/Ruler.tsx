import { results, shownPoints, type Ruler, type RulerTool } from '../draw/ruler';
import { formatArea, formatLength, type LonLat, type Units } from '../geo/measure';
import { strings } from '../strings';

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
  onTool: (tool: RulerTool) => void;
  onUnits: (units: Units) => void;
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
    <section className="balloon ruler" aria-label={strings.ruler}>
      <button className="balloon-close" aria-label={strings.close} onClick={props.onClose}>
        ×
      </button>
      <div className="balloon-body">
        <div className="buttons">
          {TOOLS.map(([tool, label]) => (
            <button key={tool} aria-pressed={tool === ruler.tool} onClick={() => props.onTool(tool)}>
              {label}
            </button>
          ))}
        </div>
        <p className="help">{HELP[ruler.tool]}</p>
        <dl>
          {rows.map(
            ([label, value]) =>
              value !== undefined && (
                <div key={label} className="field">
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ),
          )}
        </dl>
        <label className="field">
          {strings.units}
          <select value={units} onChange={(e) => props.onUnits(e.target.value as Units)}>
            <option value="metric">{strings.metric}</option>
            <option value="imperial">{strings.imperial}</option>
            <option value="nautical">{strings.nautical}</option>
          </select>
        </label>
        <div className="buttons">
          <button disabled={!ruler.done} onClick={props.onSave}>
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
        </div>
      </div>
    </section>
  );
}
