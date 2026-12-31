import { useEffect, useRef, useState, type ReactNode } from 'react';
import { deleteKey, getKey, setKey, type KeyName } from '../native';
import type { Settings } from '../settings';
import { strings } from '../strings';
import { UnitsSelect } from './UnitsSelect';

function KeyField({ name, label, onChange }: { name: KeyName; label: string; onChange: () => void }) {
  const [value, setValue] = useState('');
  const [stored, setStored] = useState(false);
  const [problem, setProblem] = useState('');
  const fail = (error: unknown) => setProblem(`${strings.keyFailed} ${String(error)}`);

  useEffect(() => {
    getKey(name).then((key) => setStored(key !== null), fail);
  }, [name]);

  const run = (action: Promise<unknown>, nowStored: boolean) =>
    action.then(() => {
      setStored(nowStored);
      setValue('');
      setProblem('');
      onChange();
    }, fail);

  return (
    <div>
      <label>
        {label}
        {/* A stored key is never shown again. */}
        <input type="password" value={value} onChange={(e) => setValue(e.target.value)} autoComplete="off" />
      </label>
      <button disabled={!value.trim()} onClick={() => void run(setKey(name, value), true)}>
        {strings.save}
      </button>
      {stored && (
        <>
          <button onClick={() => void run(deleteKey(name), false)}>{strings.remove}</button> {strings.keySaved}
        </>
      )}
      {problem && <p className="error">{problem}</p>}
    </div>
  );
}

export function SettingsDialog(props: {
  settings: Settings;
  change: (patch: Partial<Settings>) => void;
  onKeys: () => void;
  onClose: () => void;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [url, setUrl] = useState(props.settings.nominatimUrl);
  useEffect(() => dialog.current?.showModal(), []);

  return (
    <dialog ref={dialog} onClose={props.onClose}>
      <h3>{strings.settings}</h3>
      <label>
        {strings.sharpness}
        <select value={props.settings.sharpness} onChange={(e) => props.change({ sharpness: Number(e.target.value) as Settings['sharpness'] })}>
          <option value={1}>{strings.sharpness1}</option>
          <option value={1.5}>{strings.sharpness15}</option>
          <option value={2}>{strings.sharpness2}</option>
        </select>
      </label>
      <label>
        {strings.layout}
        <select value={props.settings.layout} onChange={(e) => props.change({ layout: e.target.value as Settings['layout'] })}>
          <option value="float">{strings.layoutFloat}</option>
          <option value="rail">{strings.layoutRail}</option>
        </select>
      </label>
      <UnitsSelect value={props.settings.units} onChange={(units) => props.change({ units })} />
      <h4>{strings.keys}</h4>
      <KeyField name="esri" label={strings.esriKey} onChange={props.onKeys} />
      <KeyField name="ion" label={strings.ionKey} onChange={props.onKeys} />
      <label>
        {strings.nominatimUrl}
        <input value={url} onChange={(e) => setUrl(e.target.value)} onBlur={() => url.startsWith('https://') && props.change({ nominatimUrl: url })} />
      </label>
      <h4>{strings.diagnostics}</h4>
      {props.children}
      <p>
        <button onClick={() => dialog.current?.close()}>{strings.close}</button>
      </p>
    </dialog>
  );
}
