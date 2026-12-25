/** The only place where height references are converted. Internally every height is WGS84 ellipsoidal. */
import { meanSeaLevel } from 'egm96-universal';

/** Height of the EGM96 geoid above the WGS84 ellipsoid, in metres. */
export function geoidUndulation(lonDeg: number, latDeg: number): number {
  return meanSeaLevel(latDeg, lonDeg);
}

export function seaLevelToEllipsoid(height: number, lonDeg: number, latDeg: number): number {
  return height + geoidUndulation(lonDeg, latDeg);
}

/** For the world elevation source: sea-level heights including bathymetry, which we flatten. */
export function worldHeightToEllipsoid(height: number, lonDeg: number, latDeg: number): number {
  return seaLevelToEllipsoid(Math.max(0, height), lonDeg, latDeg);
}

export function ellipsoidToSeaLevel(height: number, lonDeg: number, latDeg: number): number {
  return height - geoidUndulation(lonDeg, latDeg);
}
