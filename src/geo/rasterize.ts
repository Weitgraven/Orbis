/** A quantized-mesh tile: u west to east and v south to north in 0..32767, height quantised between min and max. */
export interface QuantizedMesh {
  u: ArrayLike<number>;
  v: ArrayLike<number>;
  height: ArrayLike<number>;
  indices: ArrayLike<number>;
  min: number;
  max: number;
}

/**
 * Samples the mesh on a size x size grid (rows north to south) in one pass over the triangles.
 * Looking up every grid point separately costs points x triangles and froze the UI at the border.
 */
export function rasterizeMesh(mesh: QuantizedMesh, size: number): Float32Array {
  const grid = new Float32Array(size * size).fill(NaN);
  const scale = (size - 1) / 32767;
  const { u, v, height, indices, min, max } = mesh;
  const EPS = 1e-6;
  for (let t = 0; t < indices.length; t += 3) {
    const a = indices[t]!;
    const b = indices[t + 1]!;
    const c = indices[t + 2]!;
    const ax = u[a]! * scale;
    const ay = v[a]! * scale;
    const bx = u[b]! * scale;
    const by = v[b]! * scale;
    const cx = u[c]! * scale;
    const cy = v[c]! * scale;
    const det = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);
    if (det === 0) continue;
    const x1 = Math.floor(Math.max(ax, bx, cx) + EPS);
    const y1 = Math.floor(Math.max(ay, by, cy) + EPS);
    for (let y = Math.ceil(Math.min(ay, by, cy) - EPS); y <= y1; y++) {
      for (let x = Math.ceil(Math.min(ax, bx, cx) - EPS); x <= x1; x++) {
        const wa = ((by - cy) * (x - cx) + (cx - bx) * (y - cy)) / det;
        const wb = ((cy - ay) * (x - cx) + (ax - cx) * (y - cy)) / det;
        const wc = 1 - wa - wb;
        if (wa < -EPS || wb < -EPS || wc < -EPS) continue;
        const h = wa * height[a]! + wb * height[b]! + wc * height[c]!;
        grid[(size - 1 - y) * size + x] = min + (h / 32767) * (max - min);
      }
    }
  }
  return grid;
}
