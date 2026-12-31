import { Cesium3DTileset, Credit, CustomShader, LightingModel, type ImageryLayer } from 'cesium';
import { strings } from '../strings';
import type { BuildingSource } from './types';

const URL =
  'https://api.pdok.nl/kadaster/3d-basisvoorziening/ogc/v1/collections/gebouwen/3dtiles/tileset.json';
const CREDIT = '3D Basisvoorziening © Kadaster, CC BY 4.0';

/**
 * The aerial photo is draped over the whole building, which smears it down the walls. Faces that stand
 * upright therefore get one plain colour; roofs keep the photo. Unlit, so that roofs are as bright as the
 * photo on the ground; a fixed, soft shade per direction keeps the walls apart.
 */
const SKIN = new CustomShader({
  lightingModel: LightingModel.UNLIT,
  fragmentShaderText: `
    void fragmentMain(FragmentInput fsInput, inout czm_modelMaterial material) {
      vec3 normal = normalize(fsInput.attributes.normalEC);
      vec3 up = normalize((czm_view * vec4(normalize(fsInput.attributes.positionWC), 0.0)).xyz);
      if (abs(dot(normal, up)) < 0.35) {
        vec3 world = normalize((czm_inverseView * vec4(normal, 0.0)).xyz);
        material.diffuse = vec3(0.36, 0.28, 0.22) * (0.8 + 0.2 * dot(world, normalize(vec3(0.3, 0.8, 0.5))));
      }
    }`,
});

/** Lays the aerial photo over the buildings, or without one shows them as PDOK delivers them. */
export function skinBuildings(tileset: Cesium3DTileset, photo?: ImageryLayer) {
  tileset.imageryLayers.removeAll();
  if (photo) tileset.imageryLayers.add(photo);
  // Without a photo the unlit shader would leave the roofs in the flat colour of the model.
  tileset.customShader = photo ? SKIN : undefined;
}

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
