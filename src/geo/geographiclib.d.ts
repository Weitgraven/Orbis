/** The package ships no types; this covers the calls we make. Latitude comes before longitude. */
declare module 'geographiclib-geodesic' {
  interface Polygon {
    AddPoint(lat: number, lon: number): void;
    Compute(reverse: boolean, sign: boolean): { area: number; perimeter: number };
  }
  const library: {
    Geodesic: {
      WGS84: {
        Inverse(lat1: number, lon1: number, lat2: number, lon2: number): { s12: number; azi1: number };
        Direct(lat1: number, lon1: number, azi1: number, s12: number): { lat2: number; lon2: number };
        Polygon(polyline: boolean): Polygon;
      };
    };
  };
  export default library;
}
