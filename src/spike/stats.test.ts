import { describe, expect, it } from 'vitest';
import { summarizeFrames } from './stats';

describe('summarizeFrames', () => {
  it('reports median fps and slow-frame percentiles from frame times in ms', () => {
    const frames = [...Array(90).fill(10), ...Array(9).fill(40), 100];
    expect(summarizeFrames(frames)).toEqual({
      frames: 100,
      medianFps: 100,
      p95Ms: 40,
      p99Ms: 40,
      worstMs: 100,
    });
  });

  it('handles no frames', () => {
    expect(summarizeFrames([])).toEqual({ frames: 0, medianFps: 0, p95Ms: 0, p99Ms: 0, worstMs: 0 });
  });
});
