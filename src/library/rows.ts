import type { Feature } from '../kml/model';

export interface Row {
  feature: Feature;
  depth: number;
}

/** The tree as the flat list that is on screen. */
export function visibleRows(roots: Feature[], open: Set<string>): Row[] {
  const rows: Row[] = [];
  const add = (feature: Feature, depth: number) => {
    rows.push({ feature, depth });
    if (open.has(feature.id)) for (const child of feature.children) add(child, depth + 1);
  };
  for (const root of roots) add(root, 0);
  return rows;
}
