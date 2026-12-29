import type { Feature, FullStyle, KmlDocument, Style } from './model';

const defaults = (): FullStyle => ({
  icon: { scale: 1, color: [255, 255, 255, 255] },
  label: { color: [255, 255, 255, 255], scale: 1 },
  line: { color: [255, 255, 255, 255], width: 1 },
  poly: { color: [255, 255, 255, 255], fill: true, outline: true },
  balloon: {},
  list: {},
});

function merge(target: FullStyle, style: Style | undefined) {
  if (!style) return;
  for (const key of ['icon', 'label', 'line', 'poly', 'balloon', 'list'] as const) Object.assign(target[key], style[key]);
}

/** The shared style behind a "#id" reference, following StyleMaps to their normal style. */
function shared(doc: KmlDocument, url: string | undefined, depth = 0): Style[] {
  if (!url?.startsWith('#') || depth > 4) return [];
  const id = url.slice(1);
  const normal = doc.styleMaps.get(id)?.normal;
  if (normal) return [...shared(doc, normal.styleUrl, depth + 1), ...(normal.style ? [normal.style] : [])];
  const style = doc.styles.get(id);
  return style ? [style] : [];
}

/** Shared style first, inline values on top. */
export function resolveStyle(doc: KmlDocument, feature: Feature): FullStyle {
  const result = defaults();
  for (const style of shared(doc, feature.styleUrl)) merge(result, style);
  merge(result, feature.style);
  return result;
}
