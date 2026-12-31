import { invoke, isTauri } from '@tauri-apps/api/core';
import { getCurrentWindow } from '@tauri-apps/api/window';

export type KeyName = 'esri' | 'ion' | 'ors';

export const getKey = (name: KeyName) =>
  isTauri() ? invoke<string | null>('get_key', { name }) : Promise.resolve(null);
export const setKey = (name: KeyName, value: string) => invoke('set_key', { name, value });
export const deleteKey = (name: KeyName) => invoke('delete_key', { name });

/** The window over the whole screen, without its title bar, or back. */
export function setWindowFullScreen(on: boolean) {
  if (isTauri()) void getCurrentWindow().setFullscreen(on);
}

export function openLink(url: string) {
  if (isTauri()) void invoke('open_link', { url });
  else window.open(url, '_blank', 'noopener');
}
