/** The BRT label tiles hold no names below this level (checked over the whole country). */
const DUTCH_FROM = 8;

/** What one source shows of a tile: all of it, its own side of the border, or nothing. No name is written twice. */
export function labelCut(kind: 'inside' | 'outside' | 'border', level: number, dutch: boolean): 'whole' | 'clip' | 'none' {
  if (level < DUTCH_FROM) return dutch ? 'none' : 'whole';
  if (kind === 'border') return 'clip';
  return (kind === 'inside') === dutch ? 'whole' : 'none';
}
