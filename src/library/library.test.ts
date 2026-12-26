// @vitest-environment jsdom
import { strToU8, zipSync } from 'fflate';
import { describe, expect, it, vi } from 'vitest';
import type { Feature } from '../kml/model';
import { Library, type IO, type Layer } from './library';
import { ancestors, visibleRows } from './rows';

const kml = (body: string) => `<kml><Document>${body}</Document></kml>`;
const link = (href: string) => `<NetworkLink><name>link</name><Link><href>${href}</href></Link></NetworkLink>`;

function setup(files: Record<string, string | Uint8Array>, remote: Record<string, string> = {}) {
  const fetched: string[] = [];
  const read = (value: string | Uint8Array | undefined) => {
    if (value === undefined) throw new Error('not found');
    return Promise.resolve(typeof value === 'string' ? strToU8(value) : value);
  };
  const io: IO = {
    readFile: (path) => read(files[path]),
    readSibling: (_path, relative) => read(files[relative]),
    fetch: (url) => (fetched.push(url), read(remote[url])),
    loadPlaces: () => Promise.resolve(null),
    savePlaces: async () => {},
    pickSave: () => Promise.resolve(null),
    writeFile: async () => {},
  };
  const layers: Layer[] = [];
  const library = new Library(io, () => {
    const layer: Layer = { screens: [], build: async () => {}, refresh: () => {}, destroy: () => void layers.splice(layers.indexOf(layer), 1), shown: () => true };
    layers.push(layer);
    return layer;
  });
  return { library, fetched, layers };
}

const names = (feature: Feature): string[] => [feature.name, ...feature.children.flatMap(names)];

describe('Library', () => {
  it('opens a file and names the document after the file when it has no name', async () => {
    const { library } = setup({ 'C:\\maps\\trip.kml': kml('<Placemark><name>a</name></Placemark>') });
    await library.open('C:\\maps\\trip.kml');
    expect(names(library.roots[0]!)).toEqual(['trip.kml', 'a']);
  });

  it('does not contact a remote host before it is allowed', async () => {
    const { library, fetched } = setup({ 'a.kml': kml(link('https://example.com/b.kml')) }, { 'https://example.com/b.kml': kml('<Placemark><name>far</name></Placemark>') });
    await library.open('a.kml');
    expect(fetched).toEqual([]);
    expect(library.pendingHosts).toEqual(['example.com']);
    await library.allowHost('example.com');
    expect(library.pendingHosts).toEqual([]);
    expect(names(library.roots[0]!)).toContain('far');
  });

  it('does not ask again for a host the user turned down, until a file is opened', async () => {
    const files = { 'a.kml': kml(link('https://example.com/b.kml')), 'c.kml': kml(link('https://example.com/d.kml')) };
    const { library, fetched } = setup(files);
    await library.open('a.kml');
    library.refuseHost('example.com');
    await library.rebuild();
    expect(library.pendingHosts).toEqual([]);
    expect(fetched).toEqual([]);
    await library.open('c.kml');
    expect(library.pendingHosts).toEqual(['example.com']);
  });

  it('follows links to files next to the KML and inside a KMZ', async () => {
    const kmz = zipSync({ 'doc.kml': strToU8(kml(link('in/b.kml'))), 'in/b.kml': strToU8(kml('<Placemark><name>inside</name></Placemark>')) });
    const { library } = setup({ 'z.kmz': kmz, 'a.kml': kml(link('b.kml')), 'b.kml': kml('<Placemark><name>next</name></Placemark>') });
    await library.open('z.kmz');
    await library.open('a.kml');
    expect(names(library.roots[0]!)).toContain('inside');
    expect(names(library.roots[1]!)).toContain('next');
  });

  it('takes files from inside a KMZ that came from the web', async () => {
    const kmz = zipSync({ 'doc.kml': strToU8(kml(link('b.kml'))), 'b.kml': strToU8(kml('<Placemark><name>packed</name></Placemark>')) });
    const { library, fetched } = setup({ 'a.kml': kml(link('https://example.com/x.kmz')) }, {});
    const io = (library as unknown as { io: IO }).io;
    io.fetch = (url) => (fetched.push(url), Promise.resolve(kmz));
    await library.open('a.kml');
    await library.allowHost('example.com');
    expect(names(library.roots[0]!)).toContain('packed');
    expect(fetched).toEqual(['https://example.com/x.kmz']);
  });

  it('refreshes on an interval, and keeps the tree when nothing changed', async () => {
    vi.useFakeTimers();
    const files: Record<string, string> = {
      'a.kml': kml('<NetworkLink><Link><href>b.kml</href><refreshMode>onInterval</refreshMode><refreshInterval>5</refreshInterval></Link></NetworkLink>'),
      'b.kml': kml('<Placemark><name>first</name></Placemark>'),
    };
    const { library, layers } = setup(files);
    await library.open('a.kml');
    const loaded = () => library.roots[0]!.children[0]!.children[0]!;
    const before = loaded();
    await vi.advanceTimersByTimeAsync(6000);
    expect(loaded()).toBe(before);
    files['b.kml'] = kml('<Placemark><name>second</name></Placemark>');
    await vi.advanceTimersByTimeAsync(6000);
    expect(names(library.roots[0]!)).toContain('second');
    expect(names(library.roots[0]!)).not.toContain('first');
    expect(layers).toHaveLength(2);
    library.destroy();
    vi.useRealTimers();
  });

  it('stops a file that links to itself', async () => {
    const { library, layers } = setup({ 'a.kml': kml(link('a.kml')) });
    await library.open('a.kml');
    expect(layers.length).toBeLessThanOrEqual(6);
  });

  it('reports a link that cannot be loaded', async () => {
    const { library } = setup({ 'a.kml': kml(link('missing.kml')) });
    await library.open('a.kml');
    expect(library.problems(library.roots[0]!.id)).toEqual([expect.stringContaining('missing.kml')]);
  });

  it('removes everything a closed document brought in', async () => {
    const { library, layers } = setup({ 'a.kml': kml(link('b.kml')), 'b.kml': kml('') });
    await library.open('a.kml');
    library.close(library.roots[0]!.id);
    expect(library.roots).toEqual([]);
    expect(layers).toEqual([]);
  });
});

describe('ancestors', () => {
  const node = (id: string, children: Feature[] = []) => ({ id, children }) as Feature;
  it('names the folders that must be open to see an item', () => {
    const tree = [node('a', [node('b', [node('c')])]), node('d')];
    expect(ancestors(tree, 'c')).toEqual(['a', 'b']);
    expect(ancestors(tree, 'd')).toEqual([]);
    expect(ancestors(tree, 'x')).toBeUndefined();
  });
});

describe('visibleRows', () => {
  const node = (id: string, children: Feature[] = []) => ({ id, children }) as Feature;
  it('lists only what open folders show, with depth', () => {
    const tree = [node('a', [node('b', [node('c')]), node('d')])];
    expect(visibleRows(tree, new Set(['a'])).map((r) => [r.feature.id, r.depth])).toEqual([['a', 0], ['b', 1], ['d', 1]]);
  });
});
