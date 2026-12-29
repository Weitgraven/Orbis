/** A gx:Tour as a list of steps. The element itself stays in the document and is saved as it was. */
import type { AltitudeMode } from '../kml/model';

export interface View {
  type: 'lookAt' | 'camera';
  lon: number;
  lat: number;
  alt: number;
  heading: number;
  tilt: number;
  roll: number;
  range: number;
  altitudeMode: AltitudeMode;
}

/** What a tour changes for as long as it plays. */
export interface Change {
  target: string;
  balloon?: boolean;
  visible?: boolean;
}

export type Step =
  | { type: 'fly'; duration: number; smooth: boolean; view: View }
  | { type: 'wait'; duration: number }
  | { type: 'pause' }
  | { type: 'update'; delay: number; changes: Change[] };

export interface Tour {
  steps: Step[];
  /** Things in the tour that are not played. */
  skipped: Set<string>;
}

const all = (element: Element, name: string) => Array.from(element.children).filter((c) => c.localName === name);
const child = (element: Element, name: string) => all(element, name)[0];
const text = (element: Element, name: string) => child(element, name)?.textContent?.trim() || undefined;
const number = (element: Element, name: string) => {
  const value = Number(text(element, name) ?? 0);
  return Number.isFinite(value) ? value : 0;
};
const seconds = (element: Element, name: string) => Math.max(0, number(element, name));

function readView(element: Element): View | undefined {
  const source = child(element, 'LookAt') ?? child(element, 'Camera');
  if (!source || !text(source, 'longitude') || !text(source, 'latitude')) return undefined;
  const mode = text(source, 'altitudeMode');
  return {
    type: source.localName === 'Camera' ? 'camera' : 'lookAt',
    lon: number(source, 'longitude'),
    lat: Math.max(-90, Math.min(90, number(source, 'latitude'))),
    alt: number(source, 'altitude'),
    heading: number(source, 'heading'),
    tilt: number(source, 'tilt'),
    roll: number(source, 'roll'),
    range: seconds(source, 'range'),
    altitudeMode: mode === 'absolute' || mode === 'relativeToGround' ? mode : mode === 'relativeToSeaFloor' ? 'relativeToGround' : 'clampToGround',
  };
}

function readChanges(update: Element, skipped: Set<string>): Change[] {
  const changes: Change[] = [];
  for (const operation of Array.from(update.children)) {
    if (operation.localName === 'targetHref') {
      if (operation.textContent?.trim()) skipped.add('changes to other files');
      continue;
    }
    if (operation.localName !== 'Change') {
      skipped.add(operation.localName);
      continue;
    }
    for (const object of Array.from(operation.children)) {
      const target = object.getAttribute('targetId');
      const change: Change = { target: target ?? '' };
      for (const property of Array.from(object.children)) {
        const on = property.textContent?.trim() === '1' || property.textContent?.trim() === 'true';
        if (property.localName === 'balloonVisibility') change.balloon = on;
        else if (property.localName === 'visibility') change.visible = on;
        else skipped.add(`changes to ${property.localName}`);
      }
      if (target && (change.balloon !== undefined || change.visible !== undefined)) changes.push(change);
    }
  }
  return changes;
}

export function readTour(element: Element): Tour {
  const skipped = new Set<string>();
  const steps: Step[] = [];
  const playlist = child(element, 'Playlist');
  for (const item of playlist ? Array.from(playlist.children) : []) {
    switch (item.localName) {
      case 'FlyTo': {
        const view = readView(item);
        if (view) steps.push({ type: 'fly', duration: seconds(item, 'duration'), smooth: text(item, 'flyToMode') === 'smooth', view });
        break;
      }
      case 'Wait':
        steps.push({ type: 'wait', duration: seconds(item, 'duration') });
        break;
      case 'TourControl':
        if (text(item, 'playMode') === 'pause') steps.push({ type: 'pause' });
        break;
      case 'AnimatedUpdate': {
        const update = child(item, 'Update');
        const changes = update ? readChanges(update, skipped) : [];
        if (changes.length) steps.push({ type: 'update', delay: seconds(item, 'delayedStart'), changes });
        break;
      }
      default:
        skipped.add(item.localName);
    }
  }
  return { steps, skipped };
}
