// @vitest-environment jsdom
import { strFromU8, strToU8, zipSync } from 'fflate';
import { describe, expect, it, vi } from 'vitest';
import { readKmlFile } from '../kml/archive';
import type { Feature } from '../kml/model';
import { Library, type IO, type Layer } from './library';

const kml = (body: string) => `<kml><Document>${body}</Document></kml>`;
const point = (name: string) => `<Placemark><name>${name}</name><Point><coordinates>5,52</coordinates></Point></Placemark>`;
const names = (f: Feature): string[] => f.children.flatMap((c) => [c.name, ...names(c)]);

function setup(files: Record<string, string | Uint8Array> = {}, places: Uint8Array | null = null) {
  const written = new Map<string, Uint8Array>();
  const saved: Uint8Array[] = [];
  let pick: string | null = null;
  const read = (name: string) => {
    const value = files[name];
    if (value === undefined) return Promise.reject(new Error('not found'));
    return Promise.resolve(typeof value === 'string' ? strToU8(value) : value);
  };
  const io: IO = {
    readFile: read,
    readSibling: (_path, relative) => read(relative),
    fetch: read,
    loadPlaces: () => Promise.resolve(places),
    savePlaces: (bytes) => (saved.push(bytes), Promise.resolve()),
    pickSave: () => Promise.resolve(pick),
    writeFile: (path, bytes) => (written.set(path, bytes), Promise.resolve()),
  };
  const layer = (): Layer => ({ screens: [], build: async () => {}, refresh: () => {}, destroy: () => {}, shown: () => true });
  const library = new Library(io, layer);
  return { library, written, saved, choose: (path: string) => (pick = path) };
}

const root = (library: Library, i: number) => library.roots[i]!;
const child = (library: Library, i: number, name: string) => {
  const find = (f: Feature): Feature | undefined => (f.name === name ? f : f.children.map(find).find(Boolean));
  return find(root(library, i))!;
};

describe('My Places', () => {
  it('starts empty, stays first and saves itself after a change', async () => {
    vi.useFakeTimers();
    const { library, saved } = setup();
    await library.openPlaces();
    expect(root(library, 0).name).toBe('My Places');
    await library.addFolder(root(library, 0).id, 'Trips');
    await vi.advanceTimersByTimeAsync(2000);
    expect(readKmlFile(saved.at(-1)!).text).toContain('Trips');
    library.close(root(library, 0).id);
    expect(library.roots).toHaveLength(1);
    vi.useRealTimers();
  });
  it('never overwrites a My Places file it could not read', async () => {
    const { library, saved } = setup({}, strToU8('not kml'));
    await expect(library.openPlaces()).rejects.toThrow();
    await library.flush();
    expect(saved).toEqual([]);
  });
});

describe('editing in the tree', () => {
  it('moves items between folders and keeps their place, with undo', async () => {
    const { library } = setup({ 'a.kml': kml(`<Folder><name>f</name></Folder>${point('p')}${point('q')}`) });
    await library.open('a.kml');
    await library.move(child(library, 0, 'q').id, child(library, 0, 'p').id, 'before');
    expect(names(root(library, 0))).toEqual(['f', 'q', 'p']);
    await library.move(child(library, 0, 'p').id, child(library, 0, 'f').id, 'into');
    expect(names(root(library, 0))).toEqual(['f', 'p', 'q']);
    expect(child(library, 0, 'f').children.map((c) => c.name)).toEqual(['p']);
    await library.undo();
    await library.undo();
    expect(names(root(library, 0))).toEqual(['f', 'p', 'q']);
    expect(library.dirty(root(library, 0).id)).toBe(true);
  });
  it('does not move a folder into itself', async () => {
    const { library } = setup({ 'a.kml': kml('<Folder><name>f</name><Folder><name>g</name></Folder></Folder>') });
    await library.open('a.kml');
    await library.move(child(library, 0, 'f').id, child(library, 0, 'g').id, 'into');
    expect(names(root(library, 0))).toEqual(['f', 'g']);
  });
  it('copies from a file into My Places with its icon', async () => {
    const icon = '<Style><IconStyle><Icon><href>i.png</href></Icon></IconStyle></Style>';
    const { library } = setup({ 'a.kml': kml(`<Placemark><name>p</name>${icon}</Placemark>`), 'i.png': new Uint8Array([7]) });
    await library.openPlaces();
    await library.open('a.kml');
    await library.copy(child(library, 1, 'p').id);
    const pasted = await library.paste(root(library, 0).id);
    expect(pasted).toBe(child(library, 0, 'p').id);
    expect(names(root(library, 0))).toEqual(['p']);
    await library.save(root(library, 0).id);
  });
  it('keeps what a network link loaded when its document is edited, and will not edit that content', async () => {
    const { library } = setup({ 'a.kml': kml(`<NetworkLink><name>l</name><Link><href>b.kml</href></Link></NetworkLink>`), 'b.kml': kml(point('far')) });
    await library.open('a.kml');
    await library.addFolder(root(library, 0).id, 'new');
    expect(names(root(library, 0))).toContain('far');
    expect(library.editable(child(library, 0, 'far').id)).toBe(false);
    await library.remove(child(library, 0, 'far').id);
    expect(names(root(library, 0))).toContain('far');
  });
  it('writes hidden items to the file', async () => {
    const { library, written } = setup({ 'a.kml': kml(point('p')) });
    await library.open('a.kml');
    library.setVisible(child(library, 0, 'p').id, false);
    await library.save(root(library, 0).id);
    expect(strFromU8(written.get('a.kml')!)).toContain('<visibility>0</visibility>');
  });
});

describe('saving', () => {
  it('saves the file an item belongs to, without asking where', async () => {
    const { library, written } = setup({ 'a.kml': kml(`<Folder><name>f</name>${point('p')}</Folder>`) });
    await library.open('a.kml');
    await library.update(child(library, 0, 'p').id, { name: 'new' });
    expect(await library.save(child(library, 0, 'new').id)).toBe(true);
    expect(strFromU8(written.get('a.kml')!)).toContain('<Folder><name>f</name><Placemark><name>new</name>');
    expect(library.dirty(root(library, 0).id)).toBe(false);
  });
  it('does not list a file twice when it is opened again', async () => {
    const { library } = setup({ 'a.kml': kml(point('p')) });
    await library.open('a.kml');
    await library.open('a.kml');
    expect(library.roots).toHaveLength(1);
  });
  it('writes a KMZ back with the files it came with', async () => {
    const kmz = zipSync({ 'doc.kml': strToU8(kml(point('p'))), 'files/x.png': new Uint8Array([1]) });
    const { library, written } = setup({ 'z.kmz': kmz });
    await library.open('z.kmz');
    await library.update(child(library, 0, 'p').id, { name: 'renamed' });
    await library.save(root(library, 0).id);
    const back = readKmlFile(written.get('z.kmz')!);
    expect(back.text).toContain('renamed');
    expect([...back.files.keys()]).toEqual(['files/x.png']);
    expect(library.dirty(root(library, 0).id)).toBe(false);
  });
  it('saves one folder on its own to a chosen file', async () => {
    const { library, written, choose } = setup({ 'a.kml': kml(`<Folder><name>f</name>${point('in')}</Folder>${point('out')}`) });
    await library.open('a.kml');
    choose('C:\\x\\f.kml');
    await library.saveAs(child(library, 0, 'f').id);
    const text = strFromU8(written.get('C:\\x\\f.kml')!);
    expect(text).toContain('in');
    expect(text).not.toContain('<name>out</name>');
  });
});

describe('the same file twice', () => {
  it('is stored once', async () => {
    const { library } = setup();
    await library.openPlaces();
    const places = root(library, 0).id;
    const bytes = new Uint8Array([1, 2, 3]);
    const first = library.addFile(places, 'orbis-star.png', bytes);
    expect(library.addFile(places, 'orbis-star.png', bytes.slice())).toBe(first);
    expect(library.addFile(places, 'orbis-star.png', new Uint8Array([4]))).not.toBe(first);
  });
});
