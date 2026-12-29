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
    if (open.has(feature.id) && !feature.hideChildren) for (const child of feature.children) add(child, depth + 1);
  };
  for (const root of roots) add(root, 0);
  return rows;
}

/** The folders above an item, outermost first. */
export function ancestors(roots: Feature[], id: string): string[] | undefined {
  for (const root of roots) {
    if (root.id === id) return [];
    const below = ancestors(root.children, id);
    if (below) return [root.id, ...below];
  }
  return undefined;
}
