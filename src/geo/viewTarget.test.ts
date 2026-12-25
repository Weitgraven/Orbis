import { describe, expect, it } from 'vitest';
import { viewTargetHeight } from './viewTarget';

describe('viewTargetHeight (ellipsoidal metres the camera looks at)', () => {
  it('is the ground at the destination, also in high mountains', async () => {
    expect(await viewTargetHeight(true, () => Promise.resolve(3090))).toBe(3090);
  });
  it('is the ellipsoid when terrain is off', async () => {
    expect(await viewTargetHeight(false, () => Promise.resolve(3090))).toBe(0);
  });
  it('falls back to Dutch ground level when the height cannot be loaded', async () => {
    expect(await viewTargetHeight(true, () => Promise.reject(new Error('offline')))).toBe(45);
  });
});
