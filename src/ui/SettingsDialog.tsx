import { useEffect, useRef, useState, type ReactNode } from 'react';
import { deleteKey, getKey, openLink, setKey, type KeyName } from '../native';
import type { Settings } from '../settings';
import { strings } from '../strings';
import { PanelHead } from './PanelHead';
import { UnitsSelect } from './UnitsSelect';
import { movable } from './movable';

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
    <div className="key">
      <label className="field">
        <span>{label}</span>
        {/* A stored key is never shown again. */}
        <input type="password" value={value} onChange={(e) => setValue(e.target.value)} autoComplete="off" />
      </label>
      <div className="buttons end">
        {stored && (
          <>
            <span className="muted">{strings.keySaved}</span>
            <button onClick={() => void run(deleteKey(name), false)}>{strings.remove}</button>
          </>
        )}
        <button disabled={!value.trim()} onClick={() => void run(setKey(name, value), true)}>
          {strings.save}
        </button>
      </div>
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
  const drag = movable('settings');
  const dialog = useRef<HTMLDialogElement | null>(null);
  const [url, setUrl] = useState(props.settings.nominatimUrl);
  useEffect(() => {
    dialog.current?.showModal();
    dialog.current?.querySelector('select')?.focus();
  }, []);

  return (
    <dialog {...drag} ref={(element) => { dialog.current = element; drag.ref(element); }} className="settings" aria-label={strings.settings} onClose={props.onClose}>
      <PanelHead title={strings.settings} onClose={() => dialog.current?.close()} />
      <label className="field">
        <span>{strings.sharpness}</span>
        <select value={props.settings.sharpness} onChange={(e) => props.change({ sharpness: Number(e.target.value) as Settings['sharpness'] })}>
          <option value={1}>{strings.sharpness1}</option>
          <option value={1.5}>{strings.sharpness15}</option>
          <option value={2}>{strings.sharpness2}</option>
        </select>
      </label>
      <label className="field">
        <span>{strings.layout}</span>
        <select value={props.settings.layout} onChange={(e) => props.change({ layout: e.target.value as Settings['layout'] })}>
          <option value="float">{strings.layoutFloat}</option>
          <option value="rail">{strings.layoutRail}</option>
          <option value="max">{strings.layoutMax}</option>
        </select>
      </label>
      <UnitsSelect value={props.settings.units} onChange={(units) => props.change({ units })} />
      <h4>{strings.keys}</h4>
      <KeyField name="esri" label={strings.esriKey} onChange={props.onKeys} />
      <KeyField name="ion" label={strings.ionKey} onChange={props.onKeys} />
      <KeyField name="ors" label={strings.orsKey} onChange={props.onKeys} />
      <p className="muted">
        {strings.orsKeyHelp}{' '}
        <button type="button" className="link" onClick={() => openLink('https://account.heigit.org/signup')}>
          {strings.orsSignUp}
        </button>
      </p>
      <label>
        {strings.nominatimUrl}
        <input value={url} onChange={(e) => setUrl(e.target.value)} onBlur={() => url.startsWith('https://') && props.change({ nominatimUrl: url })} />
      </label>
      <h4>{strings.diagnostics}</h4>
      <div className="buttons">{props.children}</div>
    </dialog>
  );
}
