import { isGoogleHost } from './icons';
import type { Link } from './model';

/** Where a document came from: a folder inside its KMZ or next to its file, or a web address. */
export interface Base {
  dir: string;
  url?: string;
}

export type Href =
  | { type: 'remote'; url: string; host: string }
  | { type: 'data' }
  | { type: 'inside'; path: string }
  | { type: 'refused' };

const refused: Href = { type: 'refused' };

function remote(address: string): Href {
  const url = new URL(address);
  if ((url.protocol !== 'https:' && url.protocol !== 'http:') || isGoogleHost(url.hostname)) return refused;
  return { type: 'remote', url: url.href, host: url.host };
}

export function classifyHref(href: string, base: Base): Href {
  const value = href.trim();
  if (!value) return refused;
  if (value.startsWith('data:')) return { type: 'data' };
  try {
    if (/^https?:\/\//i.test(value)) return remote(value);
    // Anything else with a scheme or drive letter, and absolute or network paths.
    if (/^[a-z][a-z0-9+.-]*:/i.test(value) || value.startsWith('/') || value.startsWith('\\')) return refused;
    if (base.url) return remote(new URL(value, base.url).href);
    const parts: string[] = [];
    for (const part of (base.dir + decodeURIComponent(value)).split(/[/\\]/)) {
      if (part === '..') {
        if (!parts.length) return refused;
        parts.pop();
      } else if (part && part !== '.') parts.push(part);
    }
    return parts.length ? { type: 'inside', path: parts.join('/') } : refused;
  } catch {
    return refused;
  }
}

export interface View {
  west: number;
  south: number;
  east: number;
  north: number;
}

/** Adds the current view to links that ask for it. */
export function linkUrl(url: string, link: Link, view: View) {
  if (link.viewRefreshMode !== 'onStop') return url;
  const format = link.viewFormat ?? 'BBOX=[bboxWest],[bboxSouth],[bboxEast],[bboxNorth]';
  const query = format
    .replaceAll('[bboxWest]', String(view.west))
    .replaceAll('[bboxSouth]', String(view.south))
    .replaceAll('[bboxEast]', String(view.east))
    .replaceAll('[bboxNorth]', String(view.north));
  return query ? url + (url.includes('?') ? '&' : '?') + query : url;
}
