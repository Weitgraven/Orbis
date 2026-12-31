/** F11, as in Earth Pro, or F (F11 shows the desktop on a Mac). */
export function isFullScreenKey(event: Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'metaKey' | 'altKey'>): boolean {
  if (event.ctrlKey || event.metaKey || event.altKey) return false;
  return event.key === 'F11' || event.key === 'f' || event.key === 'F';
}
