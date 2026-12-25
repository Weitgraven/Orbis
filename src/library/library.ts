import { readKmlFile } from '../kml/archive';
import { classifyHref, linkUrl, type Base, type View } from '../kml/href';
import type { Feature, KmlDocument } from '../kml/model';
import { parseKml } from '../kml/parse';
import { setVisible, walk } from '../kml/tree';

/** How the library reaches files and the web; the desktop shell provides it. */
export interface IO {
  readFile(path: string): Promise<Uint8Array>;
  /** A file next to an opened one. */
  readSibling(path: string, relative: string): Promise<Uint8Array>;
  fetch(url: string): Promise<Uint8Array>;
}

export interface Layer {
  screens: { id: string; url: string; screen: NonNullable<Feature['screen']> }[];
  build(): Promise<void>;
  refresh(): void;
  destroy(): void;
  shown(id: string): boolean;
}

export type CreateLayer = (
  doc: KmlDocument,
  resolve: (href: string) => Promise<string | undefined>,
  enabled: () => boolean,
  onLod: () => void,
) => Layer;

interface Source extends Base {
  path: string;
  files: Map<string, Uint8Array>;
}

interface Loaded {
  doc: KmlDocument;
  source: Source;
  layer: Layer;
  /** The network link feature that brought it in. */
  link?: Feature;
  parent?: Loaded;
  depth: number;
  problems: Set<string>;
  /** The KML it was read from, to tell whether a refresh changed anything. */
  text?: string;
}

const MAX_LINK_DEPTH = 5;
const MIN_REFRESH_SECONDS = 4;
const MIME: Record<string, string> = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', bmp: 'image/bmp', webp: 'image/webp', svg: 'image/svg+xml' };

const fileName = (path: string) => path.split(/[/\\]/).pop()!;
const message = (error: unknown) => (error instanceof Error ? error.message : String(error));
const directory = (path: string) => path.slice(0, path.lastIndexOf('/') + 1);

export class Library {
  roots: Feature[] = [];
  /** Web hosts that open files want to load from, waiting for the user. */
  pendingHosts: string[] = [];
  onChange: () => void = () => {};
  view: () => View = () => ({ west: -180, south: -90, east: 180, north: 90 });

  private loaded: Loaded[] = [];
  private readonly allowed = new Set<string>();
  private readonly urls = new Map<string, Promise<string | undefined>>();
  private readonly loading = new Set<Feature>();
  private readonly timers = new Map<Feature, ReturnType<typeof setTimeout>>();
  private readonly io: IO;
  private readonly createLayer: CreateLayer;

  constructor(io: IO, createLayer: CreateLayer) {
    this.io = io;
    this.createLayer = createLayer;
  }

  screens() {
    return this.loaded.flatMap((l) => l.layer.screens.filter((s) => l.layer.shown(s.id)));
  }

  /** What could not be shown or loaded, for one opened document including what it links to. */
  problems(rootId: string): string[] {
    const all = new Set<string>();
    for (const l of this.loaded) {
      let top = l;
      while (top.parent) top = top.parent;
      if (top.doc.root.id !== rootId) continue;
      for (const w of l.doc.warnings) all.add(w);
      for (const p of l.problems) all.add(p);
    }
    return [...all];
  }

  async open(path: string) {
    const file = readKmlFile(await this.io.readFile(path));
    const doc = parseKml(file.text);
    doc.root.name ||= fileName(path);
    doc.root.open = true;
    this.roots.push(doc.root);
    await this.add(doc, { path, files: file.files, dir: '' });
  }

  private async add(doc: KmlDocument, source: Source, parent?: Loaded, link?: Feature, text?: string) {
    const entry = { doc, source, parent, link, text, depth: parent ? parent.depth + 1 : 0, problems: new Set<string>() } as Loaded;
    entry.layer = this.layerFor(entry);
    this.loaded.push(entry);
    this.onChange();
    await entry.layer.build();
    await this.loadLinks();
    this.onChange();
  }

  private layerFor(entry: Loaded) {
    return this.createLayer(
      entry.doc,
      (href) => this.resolve(entry, href),
      () => !entry.parent || entry.parent.layer.shown(entry.link!.id),
      () => this.changed(),
    );
  }

  /** What a href means for this document. Files packed with it come before the web. */
  private target(source: Source, href: string) {
    const packed = classifyHref(href, { dir: source.dir });
    return packed.type === 'inside' && source.files.has(packed.path) ? packed : classifyHref(href, source);
  }

  /** Turns a href in a document into a URL the page can load. */
  private resolve(entry: Loaded, href: string): Promise<string | undefined> {
    const target = this.target(entry.source, href);
    if (target.type === 'data') return Promise.resolve(href);
    if (target.type === 'refused') {
      entry.problems.add(`not loaded: ${href}`);
      return Promise.resolve(undefined);
    }
    if (target.type === 'remote' && !this.permitted(target.host)) return Promise.resolve(undefined);
    const key = target.type === 'remote' ? target.url : `${entry.source.path}|${target.path}`;
    let url = this.urls.get(key);
    if (!url) {
      url = this.bytes(entry.source, target).then(
        (bytes) => {
          const type = MIME[key.split('?')[0]!.split('.').pop()!.toLowerCase()] ?? '';
          return URL.createObjectURL(new Blob([bytes as BlobPart], { type }));
        },
        (error: unknown) => {
          entry.problems.add(`${href}: ${message(error)}`);
          return undefined;
        },
      );
      this.urls.set(key, url);
    }
    return url;
  }

  private permitted(host: string) {
    if (this.allowed.has(host)) return true;
    if (!this.pendingHosts.includes(host)) {
      this.pendingHosts = [...this.pendingHosts, host];
      this.onChange();
    }
    return false;
  }

  private bytes(source: Source, target: { type: 'remote'; url: string } | { type: 'inside'; path: string }) {
    if (target.type === 'remote') return this.io.fetch(target.url);
    const inside = source.files.get(target.path);
    return inside ? Promise.resolve(inside) : this.io.readSibling(source.path, target.path);
  }

  async allowHost(host: string) {
    this.allowed.add(host);
    this.pendingHosts = this.pendingHosts.filter((h) => h !== host);
    await this.rebuild();
  }

  refuseHost(host: string) {
    this.pendingHosts = this.pendingHosts.filter((h) => h !== host);
    this.onChange();
  }

  /** Draws everything again, for example after the terrain changed. */
  async rebuild() {
    for (const entry of this.loaded) {
      entry.layer.destroy();
      entry.layer = this.layerFor(entry);
    }
    for (const entry of [...this.loaded]) await entry.layer.build();
    await this.loadLinks();
    this.onChange();
  }

  setVisible(id: string, visible: boolean) {
    for (const root of this.roots) if (setVisible(root, id, visible)) break;
    this.changed();
    void this.loadLinks();
  }

  private changed() {
    for (const entry of this.loaded) entry.layer.refresh();
    this.onChange();
    void this.loadLinks();
  }

  /** Loads every link that is switched on, in range and not loaded yet. */
  private async loadLinks() {
    const waiting: [Loaded, Feature][] = [];
    for (const entry of this.loaded) {
      walk(entry.doc.root, (feature) => {
        if (feature.kind !== 'networkLink' || !feature.link || this.loading.has(feature)) return;
        if (feature.children.length || !entry.layer.shown(feature.id)) return;
        // walk() also visits what other links loaded; those belong to their own entry.
        if (this.loaded.some((l) => l.link === feature)) return;
        if (!this.owns(entry, feature)) return;
        waiting.push([entry, feature]);
      });
    }
    await Promise.all(waiting.map(([entry, feature]) => this.load(entry, feature)));
  }

  private owns(entry: Loaded, feature: Feature) {
    return entry.doc.root.id.split('-')[0] === feature.id.split('-')[0];
  }

  private async load(entry: Loaded, feature: Feature) {
    const link = feature.link!;
    if (entry.depth >= MAX_LINK_DEPTH) {
      entry.problems.add(`links nested too deeply at ${link.href}`);
      return;
    }
    const target = this.target(entry.source, link.href);
    if (target.type !== 'remote' && target.type !== 'inside') {
      entry.problems.add(`not loaded: ${link.href}`);
      return;
    }
    if (target.type === 'remote' && !this.permitted(target.host)) return;
    this.loading.add(feature);
    try {
      const url = target.type === 'remote' ? linkUrl(target.url, link, this.view()) : undefined;
      const file = readKmlFile(await this.bytes(entry.source, url ? { type: 'remote', url } : target));
      if (!this.loaded.includes(entry)) return;
      if (this.loaded.find((l) => l.link === feature)?.text === file.text) return;
      const doc = parseKml(file.text);
      doc.root.name ||= fileName(link.href);
      const source: Source = url
        ? { path: entry.source.path, files: file.files, dir: '', url }
        : file.files.size
          ? { path: entry.source.path, files: file.files, dir: '' }
          : { path: entry.source.path, files: entry.source.files, dir: directory((target as { path: string }).path) };
      this.dropChildren(feature);
      feature.children = [doc.root];
      await this.add(doc, source, entry, feature, file.text);
    } catch (error) {
      entry.problems.add(`${link.href}: ${message(error)}`);
    } finally {
      this.loading.delete(feature);
      this.schedule(entry, feature);
      this.onChange();
    }
  }

  private schedule(entry: Loaded, feature: Feature) {
    const link = feature.link!;
    if (link.refreshMode !== 'onInterval' || !this.loaded.includes(entry)) return;
    clearTimeout(this.timers.get(feature));
    const seconds = Math.max(MIN_REFRESH_SECONDS, link.refreshInterval);
    this.timers.set(
      feature,
      setTimeout(() => void this.reload(entry, feature), seconds * 1000),
    );
  }

  private async reload(entry: Loaded, feature: Feature) {
    if (!this.loaded.includes(entry)) return;
    if (!entry.layer.shown(feature.id)) return this.schedule(entry, feature);
    await this.load(entry, feature);
  }

  /** Call when the camera has come to rest. */
  viewStopped() {
    for (const child of this.loaded) {
      const { parent, link } = child;
      if (!parent || !link || link.link?.viewRefreshMode !== 'onStop') continue;
      clearTimeout(this.timers.get(link));
      this.timers.set(link, setTimeout(() => void this.reload(parent, link), link.link.viewRefreshTime * 1000));
    }
  }

  private dropChildren(link: Feature) {
    const gone = this.loaded.filter((l) => l.link === link);
    for (const entry of gone) this.drop(entry);
    link.children = [];
  }

  private drop(entry: Loaded) {
    for (const child of this.loaded.filter((l) => l.parent === entry)) this.drop(child);
    entry.layer.destroy();
    walk(entry.doc.root, (f) => {
      clearTimeout(this.timers.get(f));
      this.timers.delete(f);
    });
    this.loaded = this.loaded.filter((l) => l !== entry);
  }

  close(rootId: string) {
    const entry = this.loaded.find((l) => !l.parent && l.doc.root.id === rootId);
    if (entry) this.drop(entry);
    this.roots = this.roots.filter((r) => r.id !== rootId);
    this.onChange();
  }

  find(id: string): { feature: Feature; doc: KmlDocument; resolve: (href: string) => Promise<string | undefined> } | undefined {
    for (const entry of this.loaded) {
      let found: Feature | undefined;
      walk(entry.doc.root, (f) => {
        if (f.id === id && this.owns(entry, f)) found = f;
      });
      if (found) return { feature: found, doc: entry.doc, resolve: (href) => this.resolve(entry, href) };
    }
    return undefined;
  }

  destroy() {
    for (const root of [...this.roots]) this.close(root.id);
    for (const url of this.urls.values()) void url.then((u) => u && URL.revokeObjectURL(u));
  }
}
