import { ImageryLayerCollection, type Cesium3DTileset, type ImageryLayer } from 'cesium';
import { expect, test, vi } from 'vitest';
import { skinBuildings } from './buildings';

function fake() {
  const layers = { removeAll: vi.fn(), add: vi.fn() } as unknown as ImageryLayerCollection;
  return { imageryLayers: layers, customShader: undefined } as unknown as Cesium3DTileset;
}

test('with a photo: the photo goes over the buildings and walls get their own colour', () => {
  const tileset = fake();
  const photo = {} as ImageryLayer;
  skinBuildings(tileset, photo);
  expect(tileset.imageryLayers.add).toHaveBeenCalledWith(photo);
  expect(tileset.customShader).toBeDefined();
});

test('without photos the buildings look as they come from PDOK', () => {
  const tileset = fake();
  skinBuildings(tileset, {} as ImageryLayer);
  skinBuildings(tileset);
  expect(tileset.imageryLayers.removeAll).toHaveBeenCalledTimes(2);
  expect(tileset.imageryLayers.add).toHaveBeenCalledTimes(1);
  expect(tileset.customShader).toBeUndefined();
});
