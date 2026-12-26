import { invoke } from '@tauri-apps/api/core';
import type { IO } from './library';

const bytes = async (command: string, args: Record<string, unknown>) => new Uint8Array(await invoke<ArrayBuffer>(command, args));

export const desktopIO: IO = {
  readFile: (path) => bytes('read_file', { path }),
  readSibling: (path, relative) => bytes('read_sibling', { path, relative }),
  fetch: (url) => bytes('fetch_url', { url }),
  loadPlaces: async () => {
    const stored = await bytes('load_places', {});
    return stored.length ? stored : null;
  },
  savePlaces: (contents) => invoke('save_places', contents),
  pickSave: (name) => invoke<string | null>('pick_save', { name }),
  writeFile: (path, contents) => invoke('write_file', contents, { headers: { path: encodeURIComponent(path) } }),
};
