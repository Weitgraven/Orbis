/** From a KML LookAt or Camera to where the camera itself stands and which way it faces. */
import { Cartesian3, Cartographic, Math as CesiumMath, Matrix4, Transforms } from 'cesium';
import { seaLevelToEllipsoid } from '../geo/heights';
import type { View } from './read';

export interface Pose {
  lon: number;
  lat: number;
  /** Metres above the ellipsoid. */
  height: number;
  /** Degrees; pitch -90 looks straight down. */
  heading: number;
  pitch: number;
  roll: number;
}

/** A Camera that rests on the ground would sit inside the terrain. */
const EYE_HEIGHT = 2;

/** `ground` is the ellipsoidal height of the ground at the view's point. */
export function cameraPose(view: View, ground: number): Pose {
  const altitude =
    view.altitudeMode === 'absolute' ? seaLevelToEllipsoid(view.alt, view.lon, view.lat) : view.altitudeMode === 'relativeToGround' ? ground + view.alt : ground;
  if (view.type === 'camera') {
    const height = view.altitudeMode === 'clampToGround' ? altitude + EYE_HEIGHT : altitude;
    // KML rolls about the axis pointing back at the viewer, Cesium about the one looking ahead.
    return { lon: view.lon, lat: view.lat, height, heading: view.heading, pitch: view.tilt - 90, roll: 0 - view.roll };
  }

  const heading = CesiumMath.toRadians(view.heading);
  const tilt = CesiumMath.toRadians(view.tilt);
  const target = Cartesian3.fromDegrees(view.lon, view.lat, altitude);
  const frame = Transforms.eastNorthUpToFixedFrame(target);
  const back = view.range * Math.sin(tilt);
  const position = Matrix4.multiplyByPoint(frame, new Cartesian3(-back * Math.sin(heading), -back * Math.cos(heading), view.range * Math.cos(tilt)), new Cartesian3());
  const up = Matrix4.multiplyByPointAsVector(frame, new Cartesian3(Math.sin(heading) * Math.cos(tilt), Math.cos(heading) * Math.cos(tilt), Math.sin(tilt)), new Cartesian3());
  const ahead = Matrix4.multiplyByPointAsVector(frame, new Cartesian3(Math.sin(heading) * Math.sin(tilt), Math.cos(heading) * Math.sin(tilt), -Math.cos(tilt)), new Cartesian3());

  // The same directions, seen from where the camera stands.
  const local = Matrix4.inverseTransformation(Transforms.eastNorthUpToFixedFrame(position), new Matrix4());
  const d = Matrix4.multiplyByPointAsVector(local, ahead, new Cartesian3());
  const u = Matrix4.multiplyByPointAsVector(local, up, new Cartesian3());
  // Looking (almost) straight down, only the up vector says which way we face.
  const flat = Math.hypot(d.x, d.y) > 0.1 ? d : u;
  const at = Cartographic.fromCartesian(position);
  return {
    lon: CesiumMath.toDegrees(at.longitude),
    lat: CesiumMath.toDegrees(at.latitude),
    height: at.height,
    heading: (CesiumMath.toDegrees(Math.atan2(flat.x, flat.y)) + 360) % 360,
    pitch: CesiumMath.toDegrees(Math.asin(Math.max(-1, Math.min(1, d.z)))),
    roll: 0,
  };
}
