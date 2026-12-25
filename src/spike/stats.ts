export function summarizeFrames(frameMs: number[]) {
  const sorted = [...frameMs].sort((a, b) => a - b);
  const at = (q: number) => sorted[Math.max(0, Math.ceil(q * sorted.length) - 1)] ?? 0;
  const median = at(0.5);
  const round = (v: number) => Math.round(v * 10) / 10;
  return {
    frames: sorted.length,
    medianFps: median ? round(1000 / median) : 0,
    p95Ms: round(at(0.95)),
    p99Ms: round(at(0.99)),
    worstMs: round(sorted[sorted.length - 1] ?? 0),
  };
}
