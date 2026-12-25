import type { Cesium3DTileset, ImageryProvider, TerrainProvider } from 'cesium';

export type ReportError = (message: string) => void;

interface Source<T> {
  id: string;
  /** Shown on screen whenever the source is in use. */
  attribution: string;
  create(onError: ReportError): T | Promise<T>;
}

export type ImagerySource = Source<ImageryProvider>;
export type TerrainSource = Source<TerrainProvider>;
export type BuildingSource = Source<Promise<Cesium3DTileset>>;
