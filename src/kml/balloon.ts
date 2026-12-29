import DOMPurify from 'dompurify';
import type { Feature } from './model';

export const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

type Content = Pick<Feature, 'name' | 'description' | 'extendedData'>;

/** BalloonStyle text with its $[...] entities, or the default balloon. The result is not yet safe. */
export function fillBalloon(template: string | undefined, feature: Content): string {
  const table = feature.extendedData.length
    ? `<table>${feature.extendedData.map((d) => `<tr><th>${escapeHtml(d.label)}</th><td>${escapeHtml(d.value)}</td></tr>`).join('')}</table>`
    : '';
  if (!template) return `<h3>${escapeHtml(feature.name)}</h3><div>${feature.description ?? ''}</div>${table}`;
  return template.replace(/\$\[([^\]]+)\]/g, (whole, key: string) => {
    if (key === 'name') return escapeHtml(feature.name);
    if (key === 'description') return feature.description ?? '';
    if (key === 'geDirections') return '';
    const [name, part] = key.split('/');
    const data = feature.extendedData.find((d) => d.name === name);
    if (!data) return whole;
    return escapeHtml(part === 'displayName' ? data.label : data.value);
  });
}

/** Scripts, event handlers or script links: things that work in Google Earth and not here. */
function hasScript(html: string) {
  // A parsed document that is never shown runs and loads nothing.
  const parsed = new DOMParser().parseFromString(html, 'text/html');
  return Array.from(parsed.querySelectorAll('*')).some(
    (e) => e.localName === 'script' || Array.from(e.attributes).some((a) => a.name.startsWith('on') || /^\s*javascript:/i.test(a.value)),
  );
}

/**
 * Removes anything that runs, submits or loads. Images lose their address (kept in data-src and
 * listed) so the app can decide whether to fetch them.
 */
export function sanitiseBalloon(html: string): { html: string; images: string[]; scripted: boolean } {
  const body = DOMPurify.sanitize(html, {
    RETURN_DOM: true,
    FORBID_TAGS: ['style', 'form', 'input', 'button', 'select', 'textarea', 'video', 'audio', 'source', 'svg', 'math'],
    FORBID_ATTR: ['srcset', 'background', 'poster', 'ping'],
  }) as HTMLElement;
  const images: string[] = [];
  for (const element of Array.from(body.querySelectorAll('[style]'))) {
    if (/url\s*\(|image-set|\\/i.test(element.getAttribute('style')!)) element.removeAttribute('style');
  }
  for (const image of Array.from(body.querySelectorAll('img'))) {
    const src = image.getAttribute('src');
    image.removeAttribute('src');
    if (!src) continue;
    image.setAttribute('data-src', src);
    images.push(src);
  }
  return { html: body.innerHTML, images, scripted: hasScript(html) };
}
