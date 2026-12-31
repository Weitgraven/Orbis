/** Place names over the imagery: the Dutch ones from the BRT, the rest of the world from OpenStreetMap. */
import { Credit, Math as CesiumMath, Resource, UrlTemplateImageryProvider, type Request } from 'cesium';
import { classifyRect } from '../geo/nlMask';
import { clipToNetherlands, watch } from './imagery';
import type { ImagerySource } from './types';

const PDOK_URL = 'https://service.pdok.nl/brt/achtergrondkaart/wmts/v2_0/labels/EPSG:3857/{z}/{x}/{y}.png';
const EOX_URL = 'https://tiles.maps.eox.at/wmts/1.0.0/overlay_bright_3857/default/g/{z}/{y}/{x}.png';

function labels(id: string, name: string, url: string, maximumLevel: number, attribution: string, dutch: boolean): ImagerySource {
  return {
    id,
    attribution,
    create: (onError) => {
      const provider = new UrlTemplateImageryProvider({ url, maximumLevel, credit: new Credit(attribution, true) });
      const blank = document.createElement('canvas');
      blank.width = blank.height = 256;
      provider.requestImage = (x: number, y: number, level: number, request?: Request) => {
        const r = provider.tilingScheme.tileXYToRectangle(x, y, level);
        const degrees = CesiumMath.toDegrees;
        const kind = classifyRect(degrees(r.west), degrees(r.south), degrees(r.east), degrees(r.north));
        // Each source covers one side of the border, so no name is written twice.
        if (kind === (dutch ? 'outside' : 'inside')) return Promise.resolve(blank);
        const address = url.replace('{z}', `${level}`).replace('{x}', `${x}`).replace('{y}', `${y}`);
        const image = new Resource({ url: address, request }).fetchImage() as Promise<HTMLImageElement> | undefined;
        return image?.then((img) => (kind === 'border' ? clipToNetherlands(img, x, y, level, !dutch) : img));
      };
      return watch(provider, name, onError);
    },
  };
}

export const dutchNames = labels('pdok-brt-labels', 'PDOK', PDOK_URL, 19, 'Plaatsnamen © Kadaster (BRT), CC BY 4.0', true);
export const worldNames = labels('eox-overlay', 'EOX', EOX_URL, 14, 'Names and borders: data © OpenStreetMap contributors, rendering © <a href="https://maps.eox.at/">EOX::Maps</a> and MapServer', false);
