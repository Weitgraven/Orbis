import { useEffect, useMemo, useRef } from 'react';
import { fillBalloon, sanitiseBalloon } from '../kml/balloon';
import { css } from '../render/pin';
import { resolveStyle } from '../kml/styles';
import type { Library } from '../library/library';
import { strings } from '../strings';
import { Icon } from './icons';
import { movable } from './movable';

export function Balloon({ library, id, version, onClose }: { library: Library; id: string; version: number; onClose: () => void }) {
  const body = useRef<HTMLDivElement>(null);
  const found = library.find(id);
  const style = found && resolveStyle(found.doc, found.feature).balloon;
  const { html, scripted } = useMemo(
    () => (found ? sanitiseBalloon(fillBalloon(style?.text, found.feature)) : { html: '', scripted: false }),
    [found?.feature, style?.text],
  );

  // Images come in through the library, which asks before contacting a new host.
  useEffect(() => {
    for (const image of body.current?.querySelectorAll<HTMLImageElement>('img[data-src]') ?? []) {
      void found?.resolve(image.dataset.src!).then((url) => url && (image.src = url));
    }
  }, [html, version]);

  if (!found) return null;
  return (
    <section
      className="balloon"
      {...movable('balloon')}
      style={{ background: style?.bgColor && css(style.bgColor), color: style?.textColor && css(style.textColor) }}
    >
      <button className="balloon-close" aria-label={strings.close} onClick={onClose}>
        <Icon name="close" />
      </button>
      {scripted && <p className="balloon-note">{strings.scriptBlocked}</p>}
      {/* Sanitised above: nothing in it can run, submit or load by itself. */}
      <div
        ref={body}
        className="balloon-body"
        onClick={(e) => (e.target as HTMLElement).closest('a') && e.preventDefault()}
        dangerouslySetInnerHTML={{ __html: html }}
      />
    </section>
  );
}
