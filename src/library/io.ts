import { invoke } from '@tauri-apps/api/core';
import type { IO } from './library';

const bytes = async (command: string, args: Record<string, unknown>) => new Uint8Array(await invoke<ArrayBuffer>(command, args));

export const desktopIO: IO = {
  readFile: (path) => bytes('read_file', { path }),
  readSibling: (path, relative) => bytes('read_sibling', { path, relative }),
  fetch: (url) => bytes('fetch_url', { url }),
};
