import { Cesium3DTileset, Credit } from 'cesium';
import { strings } from '../strings';
import type { BuildingSource } from './types';

const URL =
  'https://api.pdok.nl/kadaster/3d-basisvoorziening/ogc/v1/collections/gebouwen/3dtiles/tileset.json';
const CREDIT = '3D Basisvoorziening © Kadaster, CC BY 4.0';

export const pdokBuildings: BuildingSource = {
  id: 'pdok-gebouwen',
  attribution: CREDIT,
  create: async (onError) => {
    const tileset = await Cesium3DTileset.fromUrl(URL);
    tileset.tileFailed.addEventListener(() => onError(`${strings.buildingsFailed} PDOK`));
    (tileset as { credit?: Credit }).credit = new Credit(CREDIT, true);
    return tileset;
  },
};
