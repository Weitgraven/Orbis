import { invoke, isTauri } from '@tauri-apps/api/core';

export type KeyName = 'esri' | 'ion';

export const getKey = (name: KeyName) =>
  isTauri() ? invoke<string | null>('get_key', { name }) : Promise.resolve(null);
export const setKey = (name: KeyName, value: string) => invoke('set_key', { name, value });
export const deleteKey = (name: KeyName) => invoke('delete_key', { name });

export function openLink(url: string) {
  if (isTauri()) void invoke('open_link', { url });
  else window.open(url, '_blank', 'noopener');
}
