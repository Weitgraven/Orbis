export interface Box {
  north: number;
  south: number;
  east: number;
  west: number;
}

/** The north-up box around a GroundOverlay that is turned `rotation` degrees around its centre. */
export function rotatedBox(box: Box, rotation: number): Box {
  const lat = (box.north + box.south) / 2;
  const lon = (box.east + box.west) / 2;
  const squeeze = Math.cos((lat * Math.PI) / 180);
  const width = (box.east - box.west) * squeeze;
  const height = box.north - box.south;
  const cos = Math.abs(Math.cos((rotation * Math.PI) / 180));
  const sin = Math.abs(Math.sin((rotation * Math.PI) / 180));
  const halfWidth = (width * cos + height * sin) / 2 / squeeze;
  const halfHeight = (width * sin + height * cos) / 2;
  return { north: lat + halfHeight, south: lat - halfHeight, east: lon + halfWidth, west: lon - halfWidth };
}
