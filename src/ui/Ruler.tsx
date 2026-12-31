import { results, shownPoints, type Ruler, type RulerTool } from '../draw/ruler';
import { formatArea, formatLength, type LonLat, type Units, type UnitsSetting } from '../geo/measure';
import { UnitsSelect } from './UnitsSelect';
import { strings } from '../strings';
import { IconButton } from './IconButton';
import { movable } from './movable';
import { openLink } from '../native';
import type { Travel } from '../search/route';
import type { Place } from '../search/results';
import { RouteStop } from './RouteStop';

const TOOLS: [RulerTool, string][] = [
  ['line', strings.line],
  ['path', strings.path],
  ['polygon', strings.polygon],
  ['circle', strings.circle],
  ['route', strings.route],
];
const TRAVEL: [Travel, string][] = [
  ['car', strings.car],
  ['bike', strings.bike],
  ['foot', strings.foot],
];
const minutes = (seconds: number) => {
  const all = Math.round(seconds / 60);
  return all < 60 ? `${all} min` : `${Math.floor(all / 60)} h ${all % 60} min`;
};
const HELP = { line: strings.rulerTwoPoints, path: strings.rulerMany, polygon: strings.rulerMany, circle: strings.rulerCircle, route: strings.rulerRoute };

export function RulerPanel(props: {
  ruler: Ruler;
  pointer?: LonLat;
  units: Units;
  unitsSetting: UnitsSetting;
  travel: Travel;
  onTravel: (travel: Travel) => void;
  hasRouteKey: boolean;
  nominatimUrl: string;
  onStop: (place: Place) => void;
  onTool: (tool: RulerTool) => void;
  onUnits: (units: UnitsSetting) => void;
  onSave: () => void;
  onProfile: () => void;
  onClose: () => void;
}) {
  const { ruler, units } = props;
  const r = results(ruler.tool, shownPoints(ruler, props.pointer), ruler.via);
  const rows: [string, string | undefined][] = [
    [strings.length, r.length === undefined ? undefined : formatLength(r.length, units)],
    [strings.heading, r.bearing === undefined ? undefined : `${r.bearing.toFixed(1)}°`],
    [strings.radius, r.radius === undefined ? undefined : formatLength(r.radius, units)],
    [ruler.tool === 'circle' ? strings.circumference : strings.perimeter, r.perimeter === undefined ? undefined : formatLength(r.perimeter, units)],
    [strings.area, r.area === undefined || !r.area ? undefined : formatArea(r.area, units)],
    [strings.duration, r.duration === undefined ? undefined : minutes(r.duration)],
  ];
  const ready = ruler.tool === 'route' ? !!ruler.via : ruler.done;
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
      {ruler.tool === 'route' && (
        <div className="segments travel">
          {TRAVEL.map(([travel, label]) => (
            <button key={travel} aria-pressed={travel === props.travel} onClick={() => props.onTravel(travel)}>
              {label}
            </button>
          ))}
        </div>
      )}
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
      {ruler.tool === 'route' && (
        <>
          {!props.hasRouteKey && <p className="help">{strings.routeNeedsKey}</p>}
          <RouteStop nominatimUrl={props.nominatimUrl} onPick={props.onStop} />
          {!!ruler.via?.steps?.length && (
            <ol className="steps" aria-label={strings.directions}>
              {ruler.via.steps.map((step, i) => (
                <li key={i}>
                  <span>{step.text}</span>
                  {step.distance > 0 && <span className="muted">{formatLength(step.distance, units)}</span>}
                </li>
              ))}
            </ol>
          )}
          <p className="help">
            {strings.routeBy}{' '}
            <button type="button" className="link" onClick={() => openLink('https://account.heigit.org/info/tos')}>
              {strings.terms}
            </button>
          </p>
        </>
      )}
      <div className="buttons">
        <button className="primary" disabled={!ready} onClick={props.onSave}>
          {strings.saveToPlaces}
        </button>
        {(ruler.tool === 'line' || ruler.tool === 'path' || ruler.tool === 'route') && (
          <button disabled={!ready} onClick={props.onProfile}>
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
