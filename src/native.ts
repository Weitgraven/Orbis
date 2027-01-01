import { invoke, isTauri } from '@tauri-apps/api/core';
import { getCurrentWebview } from '@tauri-apps/api/webview';
import { getCurrentWindow } from '@tauri-apps/api/window';

export type KeyName = 'esri' | 'ion';

export const getKey = (name: KeyName) =>
  isTauri() ? invoke<string | null>('get_key', { name }) : Promise.resolve(null);
export const setKey = (name: KeyName, value: string) => invoke('set_key', { name, value });
export const deleteKey = (name: KeyName) => invoke('delete_key', { name });

/** The window over the whole screen, without its title bar, or back. */
export function setWindowFullScreen(on: boolean) {
  if (isTauri()) void getCurrentWindow().setFullscreen(on);
}

/**
 * Calls `left` when the window leaves the full screen, also by the system's own button or menu.
 * macOS then stops sending keys to the page, so the page gets the keyboard back.
 */
export function onFullScreenLeft(left: () => void) {
  if (!isTauri()) return () => {};
  const window_ = getCurrentWindow();
  let was = false;
  const focus = () => void getCurrentWebview().setFocus();
  const stop = window_.onResized(async () => {
    const now = await window_.isFullscreen();
    if (was && !now) {
      left();
      focus();
      // Once more, after the animation of macOS.
      window.setTimeout(focus, 1000);
    }
    was = now;
  });
  return () => void stop.then((unlisten) => unlisten());
}

export function openLink(url: string) {
  if (isTauri()) void invoke('open_link', { url });
  else window.open(url, '_blank', 'noopener');
}
