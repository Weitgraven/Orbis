import classic from '../styles/classic.css?url';
import max from '../styles/max.css?url';
import type { Settings } from '../settings';

/** Floating panels and the icon rail share one stylesheet; the black and white design has its own. */
const sheets = [classic, max].map((href) => {
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = href;
  link.media = 'not all';
  return link;
});

/** Both are loaded, so that switching is immediate; the other one applies to nothing. */
export function showStyle(layout: Settings['layout']) {
  sheets.forEach((link, i) => (link.media = (i === 1) === (layout === 'max') ? 'all' : 'not all'));
  document.documentElement.classList.toggle('rail-layout', layout === 'rail');
}

export const stylesLoaded = Promise.all(
  sheets.map(
    (link) =>
      new Promise((done) => {
        link.onload = link.onerror = done;
        document.head.append(link);
      }),
  ),
);
