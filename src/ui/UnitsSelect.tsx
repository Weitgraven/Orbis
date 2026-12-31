import type { UnitsSetting } from '../geo/measure';
import { strings } from '../strings';

/** The one units preference; the same list appears wherever it can be changed. */
export function UnitsSelect(props: { value: UnitsSetting; onChange: (units: UnitsSetting) => void }) {
  return (
    <label className="field">
      <span>{strings.units}</span>
      <select value={props.value} onChange={(e) => props.onChange(e.target.value as UnitsSetting)}>
        <option value="system">{strings.systemDefault}</option>
        <option value="metric">{strings.metric}</option>
        <option value="imperial">{strings.imperial}</option>
        <option value="nautical">{strings.nautical}</option>
      </select>
    </label>
  );
}
