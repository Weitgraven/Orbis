import type { Feature } from './model';

export type CheckState = 'on' | 'off' | 'mixed';

export function checkState(feature: Feature): CheckState {
  if (!feature.children.length) return feature.visible ? 'on' : 'off';
  const states = new Set(feature.children.map(checkState));
  return states.size === 1 ? [...states][0]! : 'mixed';
}

function setAll(feature: Feature, visible: boolean) {
  feature.visible = visible;
  for (const child of feature.children) setAll(child, visible);
}

/** Switches a whole branch; turning something on also turns on the folders above it. */
export function setVisible(root: Feature, id: string, visible: boolean): boolean {
  if (root.id === id) {
    setAll(root, visible);
    return true;
  }
  const found = root.children.some((child) => setVisible(child, id, visible));
  if (found) root.visible = visible || root.children.some((child) => child.visible);
  return found;
}

export function walk(feature: Feature, visit: (f: Feature) => void) {
  visit(feature);
  for (const child of feature.children) walk(child, visit);
}
