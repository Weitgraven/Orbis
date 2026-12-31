import { readKmlFile, writeKmz } from '../kml/archive';
import * as edits from '../kml/edit';
import { classifyHref, linkUrl, type Base, type View } from '../kml/href';
import type { Feature, Geometry, KmlDocument } from '../kml/model';
import { parseKml, serialize } from '../kml/parse';
import { timeRange } from '../kml/time';
import { setVisible, walk } from '../kml/tree';

/** How the library reaches files and the web; the desktop shell provides it. */
export interface IO {
  readFile(path: string): Promise<Uint8Array>;
  /** A file next to an opened one. */
  readSibling(path: string, relative: string): Promise<Uint8Array>;
  fetch(url: string): Promise<Uint8Array>;
  loadPlaces(): Promise<Uint8Array | null>;
  savePlaces(bytes: Uint8Array): Promise<void>;
  /** Lets the user choose where to save; null when cancelled. */
  pickSave(name: string): Promise<string | null>;
  writeFile(path: string, bytes: Uint8Array): Promise<void>;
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
  /** Where on disk it was opened from. */
  path?: string;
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
  key: number;
  /** Shown when the document has no name of its own. */
  title: string;
  /** My Places: kept by the app itself. */
  places?: boolean;
  /** Name of the KML inside its KMZ. */
  main?: string;
  dirty?: boolean;
  /** Packed files that were not in the file when it was opened. */
  added: Set<string>;
}

const MAX_LINK_DEPTH = 5;
const MIN_REFRESH_SECONDS = 4;
const MIME: Record<string, string> = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', bmp: 'image/bmp', webp: 'image/webp', svg: 'image/svg+xml' };

const fileName = (path: string) => path.split(/[/\\]/).pop()!;
const message = (error: unknown) => (error instanceof Error ? error.message : String(error));
const directory = (path: string) => path.slice(0, path.lastIndexOf('/') + 1);

const AUTOSAVE_MS = 1000;
let keys = 0;

export class Library {
  /** Web hosts that open files want to load from, waiting for the user. */
  pendingHosts: string[] = [];
  onChange: () => void = () => {};
  onError: (message: string) => void = () => {};
  view: () => View = () => ({ west: -180, south: -90, east: 180, north: 90 });

  private loaded: Loaded[] = [];
  private readonly history = new edits.History();
  private clip?: edits.Clip;
  private autosave?: ReturnType<typeof setTimeout>;
  private readonly allowed = new Set<string>();
  /** Hosts the user turned down. Redrawing must not ask again; opening a file does. */
  private readonly refused = new Set<string>();
  private readonly urls = new Map<string, Promise<string | undefined>>();
  private readonly loading = new Set<Feature>();
  private readonly timers = new Map<Feature, ReturnType<typeof setTimeout>>();
  private readonly io: IO;
  private readonly createLayer: CreateLayer;

  constructor(io: IO, createLayer: CreateLayer) {
    this.io = io;
    this.createLayer = createLayer;
  }

  /** The top of every open document; My Places first. */
  get roots(): Feature[] {
    return this.loaded.filter((l) => !l.parent).map((l) => l.doc.root);
  }

  get canUndo() {
    return this.history.canUndo;
  }

  get canRedo() {
    return this.history.canRedo;
  }

  get canPaste() {
    return !!this.clip;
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

  /** Returns the root for this file, also when it was open already: two copies would overwrite each other. */
  async open(path: string): Promise<Feature> {
    const same = this.loaded.find((l) => !l.parent && l.source.path === path);
    if (same) return same.doc.root;
    const file = readKmlFile(await this.io.readFile(path));
    const doc = parseKml(file.text);
    this.refused.clear();
    await this.add(doc, { path, files: file.files, dir: '' }, { title: fileName(path), main: file.main });
    return doc.root;
  }

  /** Throws when the stored file cannot be read; it is then left alone. */
  async openPlaces() {
    const bytes = await this.io.loadPlaces();
    const file = bytes ? readKmlFile(bytes) : undefined;
    const doc = file ? parseKml(file.text) : edits.createDocument('My Places');
    await this.add(doc, { files: file?.files ?? new Map(), dir: '' }, { title: 'My Places', places: true });
  }

  private async add(doc: KmlDocument, source: Source, extra: Partial<Loaded> & { title: string }) {
    const entry = {
      doc,
      source,
      depth: extra.parent ? extra.parent.depth + 1 : 0,
      problems: new Set<string>(),
      added: new Set<string>(),
      key: ++keys,
      ...extra,
    } as Loaded;
    this.present(entry);
    entry.layer = this.layerFor(entry);
    if (entry.places) this.loaded.unshift(entry);
    else this.loaded.push(entry);
    this.onChange();
    await entry.layer.build();
    await this.loadLinks();
    this.onChange();
  }

  /** What the tree shows that the file itself does not say; also restores links after a reread. */
  private present(entry: Loaded) {
    entry.doc.root.name ||= entry.title;
    if (!entry.parent) entry.doc.root.open = true;
    for (const child of this.loaded.filter((l) => l.parent === entry)) {
      const link = this.featureIn(entry, child.link!.id);
      if (link) {
        child.link = link;
        link.children = [child.doc.root];
      } else this.drop(child);
    }
  }

  private featureIn(entry: Loaded, id: string): Feature | undefined {
    let found: Feature | undefined;
    walk(entry.doc.root, (f) => {
      if (f.id === id && this.owns(entry, f)) found = f;
    });
    return found;
  }

  private locate(id: string): { entry: Loaded; feature: Feature } | undefined {
    for (const entry of this.loaded) {
      const feature = this.featureIn(entry, id);
      if (feature) return { entry, feature };
    }
    return undefined;
  }

  /** Content that came in through a network link belongs to someone else. */
  editable(id: string) {
    const found = this.locate(id);
    return !!found && !found.entry.parent;
  }

  dirty(rootId: string) {
    return !!this.locate(rootId)?.entry.dirty;
  }

  /** Is there work in an opened file that is not on disk yet? */
  unsaved() {
    return this.loaded.filter((l) => !l.parent && !l.places && l.dirty).map((l) => l.doc.root);
  }

  private async commit(change: edits.Change) {
    this.history.run(change);
    await this.changedDocument(change.doc);
  }

  private async changedDocument(doc: KmlDocument) {
    const entry = this.loaded.find((l) => l.doc === doc);
    if (!entry) return;
    this.present(entry);
    this.touch(entry);
    this.onChange();
    // Draw the new state before the old one goes, so nothing flickers.
    const old = entry.layer;
    entry.layer = this.layerFor(entry);
    await entry.layer.build();
    old.destroy();
    await this.loadLinks();
    this.onChange();
  }

  private touch(entry: Loaded) {
    entry.dirty = true;
    if (!entry.places) return;
    clearTimeout(this.autosave);
    this.autosave = setTimeout(() => void this.flush().catch((error: unknown) => this.onError(message(error))), AUTOSAVE_MS);
  }

  /** Saves My Places now if it changed. */
  async flush() {
    clearTimeout(this.autosave);
    const entry = this.loaded.find((l) => l.places);
    if (!entry?.dirty) return;
    entry.dirty = false;
    try {
      await this.io.savePlaces(writeKmz(serialize(entry.doc), entry.source.files));
    } catch (error) {
      entry.dirty = true;
      throw error;
    }
  }

  async undo() {
    const change = this.history.undo();
    if (change) await this.changedDocument(change.doc);
  }

  async redo() {
    const change = this.history.redo();
    if (change) await this.changedDocument(change.doc);
  }

  /** Where something new goes when `id` is selected: inside a folder, otherwise next to it. */
  private destination(id: string): { entry: Loaded; parent: Element; before: Element | null } | undefined {
    const found = this.locate(id);
    if (!found || found.entry.parent) return undefined;
    const { entry, feature } = found;
    if (feature.kind === 'folder' || feature.kind === 'document') return { entry, parent: feature.source, before: null };
    const parent = feature.source.parentElement;
    return parent && parent.localName !== 'kml' ? { entry, parent, before: feature.source.nextElementSibling } : undefined;
  }

  /** Adds an element made by `create` at the selection; returns the new feature's id. */
  async insert(targetId: string, create: (doc: KmlDocument) => Element): Promise<string | undefined> {
    const to = this.destination(targetId);
    if (!to) return undefined;
    const element = create(to.entry.doc);
    const id = to.entry.doc.nextId();
    to.entry.doc.ids.set(element, id);
    await this.commit(edits.insert(to.entry.doc, to.parent, element, to.before));
    return id;
  }

  addFolder(targetId: string, name: string) {
    return this.insert(targetId, (doc) => edits.createFolder(doc, name));
  }

  /** Stores a file with a document and returns the href to use for it. */
  addFile(targetId: string, name: string, bytes: Uint8Array): string | undefined {
    const entry = this.destination(targetId)?.entry ?? this.locate(targetId)?.entry;
    if (!entry || entry.parent) return undefined;
    const safe = name.replace(/[^\w.-]+/g, '_');
    let href = `files/${safe}`;
    for (let n = 2; entry.source.files.has(href); n++) {
      // The same picture chosen again is stored once.
      const held = entry.source.files.get(href)!;
      if (held.length === bytes.length && held.every((byte, i) => byte === bytes[i])) return href;
      href = `files/${n}-${safe}`;
    }
    entry.source.files.set(href, bytes);
    entry.added.add(href);
    return href;
  }

  async update(id: string, props: edits.Props) {
    const found = this.locate(id);
    if (!found || found.entry.parent) return;
    await this.commit(edits.replace(found.entry.doc, found.feature, (element) => edits.setProps(element, props)));
  }

  /** Properties and shape together, as one step to undo. */
  async change(id: string, props: edits.Props, geometry?: Geometry) {
    const found = this.locate(id);
    if (!found || found.entry.parent) return;
    await this.commit(
      edits.replace(found.entry.doc, found.feature, (element) => {
        edits.setProps(element, props);
        if (geometry) edits.setGeometry(element, geometry);
      }),
    );
  }

  private removable(id: string) {
    const found = this.locate(id);
    return found && !found.entry.parent && found.feature !== found.entry.doc.root ? found : undefined;
  }

  async remove(id: string) {
    const found = this.removable(id);
    if (found) await this.commit(edits.remove(found.entry.doc, found.feature.source));
  }

  /** Reads files a feature refers to next to its document, so that a copy can take them along. */
  private async clipOf(entry: Loaded, feature: Feature): Promise<edits.Clip> {
    const clip = edits.extract(entry.doc, entry.source.files, feature.source);
    const { path, url } = entry.source;
    if (!path || url) return clip;
    for (const part of [clip.element, ...clip.styles]) {
      for (const href of Array.from(part.getElementsByTagName('*')).filter((e) => e.localName === 'href')) {
        const name = href.textContent!.trim();
        const target = classifyHref(name, { dir: '' });
        if (target.type !== 'inside' || clip.files.has(name) || /\.km[lz]$/i.test(name)) continue;
        await this.io.readSibling(path, target.path).then((bytes) => clip.files.set(name, bytes), () => {});
      }
    }
    return clip;
  }

  async copy(id: string) {
    const found = this.locate(id);
    if (found) this.clip = await this.clipOf(found.entry, found.feature);
    this.onChange();
  }

  /** Returns the id of what was pasted. */
  async paste(targetId: string): Promise<string | undefined> {
    const to = this.destination(targetId);
    if (!to || !this.clip) return;
    const held = new Set(to.entry.source.files.keys());
    const change = edits.paste(to.entry.doc, to.entry.source.files, this.clip, to.parent, to.before);
    for (const name of to.entry.source.files.keys()) if (!held.has(name)) to.entry.added.add(name);
    const id = to.entry.doc.nextId();
    to.entry.doc.ids.set(change.element, id);
    await this.commit(change);
    return id;
  }

  /** Drag and drop in the tree. */
  async move(id: string, targetId: string, where: 'into' | 'before' | 'after') {
    const from = this.removable(id);
    const to = this.locate(targetId);
    if (!from || !to || to.entry.parent || id === targetId || from.feature.source.contains(to.feature.source)) return;
    const target = to.feature.source;
    let parent: Element | null = target;
    let before: Element | null = null;
    if (where !== 'into') {
      parent = target.parentElement;
      before = where === 'before' ? target : target.nextElementSibling;
    } else if (to.feature.kind !== 'folder' && to.feature.kind !== 'document') return;
    if (!parent || parent.localName === 'kml' || before === from.feature.source) return;
    if (from.entry === to.entry) {
      const element = from.feature.source;
      const doc = from.entry.doc;
      const out = edits.remove(doc, element);
      // Where it goes back to on undo must be noted while it is still in place.
      const put = edits.insert(doc, parent, element, before);
      await this.commit(edits.together([out, put]));
    } else {
      const clip = await this.clipOf(from.entry, from.feature);
      const held = new Set(to.entry.source.files.keys());
      const add = edits.paste(to.entry.doc, to.entry.source.files, clip, parent, before);
      for (const name of to.entry.source.files.keys()) if (!held.has(name)) to.entry.added.add(name);
      await this.commit(add);
      await this.remove(id);
    }
  }

  /** Writes the document an item belongs to back to its file; asks for a place when it has none. */
  async save(id: string): Promise<boolean> {
    const found = this.locate(id);
    if (!found || found.entry.parent) return false;
    const { entry } = found;
    if (entry.places) {
      entry.dirty = true;
      await this.flush();
      return true;
    }
    const path = entry.source.path;
    const packs = /\.kmz$/i.test(path ?? '');
    if (!path || (!packs && entry.added.size)) return this.saveAs(entry.doc.root.id);
    const text = serialize(entry.doc);
    await this.io.writeFile(path, packs ? writeKmz(text, entry.source.files, entry.main) : new TextEncoder().encode(text));
    entry.dirty = false;
    this.onChange();
    return true;
  }

  async saveAs(id: string): Promise<boolean> {
    const found = this.locate(id);
    if (!found) return false;
    const { entry, feature } = found;
    const whole = feature === entry.doc.root;
    let doc = entry.doc;
    let files = entry.source.files;
    if (!whole) {
      const clip = await this.clipOf(entry, feature);
      ({ doc, files } = edits.documentFrom(clip, feature.name));
    }
    const safe = (feature.name || 'places').replace(/[<>:"/\\|?*]+/g, '_').replace(/\.km[lz]$/i, '');
    const path = await this.io.pickSave(`${safe}.${files.size ? 'kmz' : 'kml'}`);
    if (!path) return false;
    const packs = /\.kmz$/i.test(path);
    if (!packs && whole && entry.added.size) throw new Error('this has its own images; save it as KMZ');
    const text = serialize(doc);
    await this.io.writeFile(path, packs ? writeKmz(text, files) : new TextEncoder().encode(text));
    if (whole && !entry.places) {
      entry.source = { ...entry.source, path };
      entry.main = undefined;
      entry.dirty = false;
    }
    this.onChange();
    return true;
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
    const key = target.type === 'remote' ? target.url : `${entry.key}|${target.path}`;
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
    if (!this.refused.has(host) && !this.pendingHosts.includes(host)) {
      this.pendingHosts = [...this.pendingHosts, host];
      this.onChange();
    }
    return false;
  }

  private bytes(source: Source, target: { type: 'remote'; url: string } | { type: 'inside'; path: string }) {
    if (target.type === 'remote') return this.io.fetch(target.url);
    const inside = source.files.get(target.path);
    if (inside) return Promise.resolve(inside);
    return source.path ? this.io.readSibling(source.path, target.path) : Promise.reject(new Error('the file is not packed with it'));
  }

  async allowHost(host: string) {
    this.allowed.add(host);
    this.refused.delete(host);
    this.pendingHosts = this.pendingHosts.filter((h) => h !== host);
    await this.rebuild();
  }

  refuseHost(host: string) {
    this.refused.add(host);
    this.pendingHosts = this.pendingHosts.filter((h) => h !== host);
    this.onChange();
  }

  /** The period that the open files cover. */
  times() {
    return timeRange(this.loaded.map((l) => l.doc.root));
  }

  /** Shows and hides anew, for example after the time slider moved. */
  refresh() {
    for (const entry of this.loaded) entry.layer.refresh();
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

  /** Visibility is stored in the file, but is not something to undo. */
  setVisible(id: string, visible: boolean) {
    const before = new Map<Feature, boolean>();
    for (const root of this.roots) walk(root, (f) => before.set(f, f.visible));
    for (const root of this.roots) if (setVisible(root, id, visible)) break;
    for (const entry of this.loaded) {
      if (entry.parent) continue;
      walk(entry.doc.root, (f) => {
        if (!this.owns(entry, f) || before.get(f) === f.visible) return;
        edits.setProps(f.source, { visible: f.visible });
        this.touch(entry);
      });
    }
    this.changed();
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
      if (this.loaded.find((l) => l.link?.id === feature.id)?.text === file.text) return;
      const doc = parseKml(file.text);
      const source: Source = url
        ? { path: entry.source.path, files: file.files, dir: '', url }
        : file.files.size
          ? { path: entry.source.path, files: file.files, dir: '' }
          : { path: entry.source.path, files: entry.source.files, dir: directory((target as { path: string }).path) };
      this.dropChildren(feature);
      feature.children = [doc.root];
      await this.add(doc, source, { title: fileName(link.href), parent: entry, link: feature, text: file.text });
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
    if (!entry || entry.places) return;
    this.history.forget(entry.doc);
    this.drop(entry);
    this.onChange();
  }

  find(id: string): { feature: Feature; doc: KmlDocument; resolve: (href: string) => Promise<string | undefined> } | undefined {
    const found = this.locate(id);
    return found && { feature: found.feature, doc: found.entry.doc, resolve: (href) => this.resolve(found.entry, href) };
  }

  destroy() {
    clearTimeout(this.autosave);
    for (const entry of this.loaded.filter((l) => !l.parent)) this.drop(entry);
    for (const url of this.urls.values()) void url.then((u) => u && URL.revokeObjectURL(u));
  }
}
