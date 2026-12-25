/** [lon, lat, PDOK height minus world height in metres], measured along the border. */
export type BorderSample = [number, number, number];

const M_PER_DEGREE = 111_320;

/**
 * How much to add to a world height near the Dutch border so it meets the PDOK terrain. It depends
 * only on the position, so neighbouring tiles agree and no cracks appear.
 */
export function createBorderOffset(samples: BorderSample[], radius: number) {
  const cellLat = radius / M_PER_DEGREE;
  const cellLon = cellLat / 0.6; // at least the radius wide up to 53 degrees north
  const cells = new Map<string, BorderSample[]>();
  for (const sample of samples) {
    const key = `${Math.floor(sample[0] / cellLon)}/${Math.floor(sample[1] / cellLat)}`;
    const cell = cells.get(key);
    if (cell) cell.push(sample);
    else cells.set(key, [sample]);
  }
  return (lon: number, lat: number): number => {
    const cx = Math.floor(lon / cellLon);
    const cy = Math.floor(lat / cellLat);
    const scaleX = M_PER_DEGREE * Math.cos((lat * Math.PI) / 180);
    let sum = 0;
    let weights = 0;
    let nearest = radius;
    for (let x = cx - 1; x <= cx + 1; x++) {
      for (let y = cy - 1; y <= cy + 1; y++) {
        for (const [slon, slat, difference] of cells.get(`${x}/${y}`) ?? []) {
          const distance = Math.hypot((lon - slon) * scaleX, (lat - slat) * M_PER_DEGREE);
          if (distance >= radius) continue;
          // Weight grows steeply close to a sample, so the measured value is met on the border.
          const weight = (1 - distance / radius) ** 2 / (distance * distance + 1);
          sum += difference * weight;
          weights += weight;
          nearest = Math.min(nearest, distance);
        }
      }
    }
    return weights ? (sum / weights) * (1 - nearest / radius) : 0;
  };
}
