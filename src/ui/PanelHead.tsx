import { strings } from '../strings';
import { IconButton } from './IconButton';

/** The top of every panel over the globe: what it is, and the way out. */
export function PanelHead({ title, onClose }: { title: string; onClose: () => void }) {
  return (
    <header className="panel-head">
      <h2>{title}</h2>
      <IconButton icon="close" label={strings.close} onClick={onClose} />
    </header>
  );
}
