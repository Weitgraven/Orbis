import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';

export interface KmlFile {
  text: string;
  /** The other files in a KMZ, by their path inside it. */
  files: Map<string, Uint8Array>;
  /** Name of the KML inside a KMZ. */
  main?: string;
}

export function writeKmz(text: string, files: Map<string, Uint8Array>, main = 'doc.kml') {
  return zipSync({ [main]: strToU8(text), ...Object.fromEntries(files) });
}

export interface Limits {
  total: number;
  entry: number;
  entries: number;
}

const LIMITS: Limits = { total: 500e6, entry: 200e6, entries: 10_000 };

const escapes = (path: string) => path.startsWith('/') || path.includes('\\') || path.includes(':') || path.split('/').includes('..');

/** Reads KML or KMZ. Nothing is written to disk; sizes are checked before anything is unpacked. */
export function readKmlFile(bytes: Uint8Array, limits: Limits = LIMITS): KmlFile {
  if (!(bytes[0] === 0x50 && bytes[1] === 0x4b)) {
    if (bytes.length > limits.entry) throw new Error('the file is too large');
    return { text: decode(bytes), files: new Map() };
  }
  let total = 0;
  let entries = 0;
  const unpacked = unzipSync(bytes, {
    filter: (file) => {
      total += file.originalSize;
      if (++entries > limits.entries || file.originalSize > limits.entry || total > limits.total) {
        throw new Error('the archive unpacks to something too large');
      }
      return !file.name.endsWith('/') && !escapes(file.name);
    },
  });
  const names = Object.keys(unpacked);
  const main = names.find((n) => n.toLowerCase() === 'doc.kml') ?? names.find((n) => n.toLowerCase().endsWith('.kml'));
  if (!main) throw new Error('the KMZ holds no KML file');
  const files = new Map(names.filter((n) => n !== main).map((n) => [n, unpacked[n]!]));
  return { text: decode(unpacked[main]!), files, main };
}

function decode(bytes: Uint8Array) {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder('utf-16le').decode(bytes);
  const declared = /^[^>]*encoding=["']([\w-]+)["']/.exec(strFromU8(bytes.subarray(0, 200), true))?.[1];
  let text: string;
  try {
    text = new TextDecoder(declared ?? 'utf-8').decode(bytes);
  } catch {
    text = new TextDecoder().decode(bytes);
  }
  return text.replace(/^\uFEFF/, '');
}
