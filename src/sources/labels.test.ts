import { describe, expect, it } from 'vitest';
import { labelCut } from './labelCut';

describe('labelCut', () => {
  it('lets the world names cover the Netherlands while the BRT has none (levels 0-7)', () => {
    for (const kind of ['inside', 'border', 'outside'] as const) {
      expect(labelCut(kind, 7, false)).toBe('whole');
      expect(labelCut(kind, 7, true)).toBe('none');
    }
  });
  it('gives each source its own side of the border from level 8', () => {
    expect(labelCut('inside', 8, true)).toBe('whole');
    expect(labelCut('inside', 8, false)).toBe('none');
    expect(labelCut('outside', 8, true)).toBe('none');
    expect(labelCut('outside', 8, false)).toBe('whole');
    expect(labelCut('border', 8, true)).toBe('clip');
    expect(labelCut('border', 8, false)).toBe('clip');
  });
});
