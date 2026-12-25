import { describe, expect, it } from 'vitest';
import { geoidUndulation, seaLevelToEllipsoid, worldHeightToEllipsoid , ellipsoidToSeaLevel } from './heights';

describe('heights', () => {
  it('puts the EGM96 geoid above the ellipsoid by 43-47 m in the Netherlands', () => {
    const n = geoidUndulation(5.1216, 52.0907);
    expect(n).toBeGreaterThan(43);
    expect(n).toBeLessThan(47);
  });

  it('is strongly negative south of India (known EGM96 low, about -100 m)', () => {
    expect(geoidUndulation(79, 4)).toBeLessThan(-90);
  });

  it('adds the undulation to a sea-level height', () => {
    expect(seaLevelToEllipsoid(10, 5.1216, 52.0907)).toBeCloseTo(10 + geoidUndulation(5.1216, 52.0907), 6);
  });
});

describe('worldHeightToEllipsoid', () => {
  it('draws the sea flat at sea level instead of showing the seabed', () => {
    expect(worldHeightToEllipsoid(-3000, 3, 54)).toBeCloseTo(geoidUndulation(3, 54), 6);
  });
  it('keeps land heights', () => {
    expect(worldHeightToEllipsoid(200, 6, 50.6)).toBeCloseTo(200 + geoidUndulation(6, 50.6), 6);
  });
});

describe('ellipsoidToSeaLevel', () => {
  it('is the inverse of seaLevelToEllipsoid', () => {
    expect(ellipsoidToSeaLevel(seaLevelToEllipsoid(12, 5.12, 52.09), 5.12, 52.09)).toBeCloseTo(12, 6);
  });
});
