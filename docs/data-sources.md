# Data sources

Checked against the live services on 2026-12-25. "Not verified" means exactly that: check before coding against it.

## Summary

| Purpose | Source | Key | Licence | Height reference |
|---|---|---|---|---|
| NL aerial photos | PDOK luchtfoto WMTS | none | CC BY 4.0 | n/a |
| NL terrain | PDOK 3D Basisvoorziening DTM | none | CC BY 4.0 | ellipsoidal (measured) |
| NL buildings | PDOK 3D Basisvoorziening 3D Tiles | none | CC BY 4.0 | ellipsoidal (measured, see phase-0.md) |
| NL address search | PDOK Locatieserver | none | not verified | n/a |
| World imagery, keyed | Esri World Imagery | user's ArcGIS key | Esri Master Agreement | n/a |
| World history | Esri World Imagery Wayback | use the Esri key | Esri Master Agreement | n/a |
| World imagery, keyless | EOX Sentinel-2 cloudless **2016** | none | CC BY 4.0 | n/a |
| World terrain, keyed | Cesium World Terrain | user's ion token | Cesium ion terms | ellipsoidal (not verified) |
| World terrain, keyless | AWS Terrain Tiles (Terrarium) | none | mixed, attribution required | sea level, per source |
| World search | Nominatim | none | ODbL + usage policy | n/a |
| NL place names | PDOK BRT Achtergrondkaart, WMTS layer `labels` | none | CC BY 4.0 | n/a |
| World place names and borders | EOX `overlay_bright_3857` | none | OpenStreetMap data, attribution (EOX and MapServer) | n/a |
| Routes | openrouteservice (HeiGIT) | user's own free key | results CC BY-SA 4.0 | n/a |
| 3D cities (phase 7) | Google Photorealistic 3D Tiles via ion | user's ion token | Google Maps Platform terms | ellipsoidal (not verified) |

## PDOK aerial photos

- Capabilities: `https://service.pdok.nl/hwh/luchtfotorgb/wmts/v1_0?request=GetCapabilities&service=wmts`
- Tiles: `https://service.pdok.nl/hwh/luchtfotorgb/wmts/v1_0/{layer}/EPSG:3857/{z}/{x}/{y}.jpeg` (matrices 00-21)
- Current: `Actueel_orthoHR` (8 cm), `Actueel_ortho25` (25 cm)
- History (phase 5):

| Year | High resolution | 25 cm |
|---|---|---|
| 2026 | `2026_orthoHR` (5 and 8 cm) | `2026_quickortho25` |
| 2025 | `2025_orthoHR` | `2025_ortho25` |
| 2022-2024 | `{year}_orthoHR` | `{year}_ortho25` |
| 2021 | `2021_orthoHR` | - |
| 2016-2020 | - | `{year}_ortho25` |

- CORS: `*`. Capabilities: fees none, keyword "open data cc-by".
- Attribution: `Luchtfoto © Beeldmateriaal.nl, CC BY 4.0`. The exact wording is our choice; a required string was not found.

## PDOK 3D Basisvoorziening

- Root: `https://api.pdok.nl/kadaster/3d-basisvoorziening/ogc/v1` (licence link: CC BY 4.0)
- Buildings: `.../collections/gebouwen/3dtiles` (tileset JSON; add `?f=json`). 3D Tiles 1.1, glb with `EXT_meshopt_compression`, `KHR_mesh_quantization`, `EXT_mesh_features`, `EXT_structural_metadata`. LoD 2.2, LoD 1.3 where AHN is missing.
- Terrain (DTM): `.../collections/digitaalterreinmodel/quantized-mesh` (`layer.json` below it). Quantized-mesh 1.0, TMS, EPSG:4326, max zoom 15, octvertexnormals, bounds 3.35-7.36 E, 50.74-53.53 N.
- `terreinen` 3D Tiles (ground surfaces, roads, water) also exists. Not planned: it would overlap the DTM.
- CORS: `*`.
- Attribution: `3D Basisvoorziening © Kadaster, CC BY 4.0`.

Checked 2026-12-26: DTM tiles up to zoom 13 hold only zeros; zoom 14 and 15 hold heights. Orbis uses the world elevation below zoom 14.

### Measured heights (DTM, zoom 15 tile headers, min / max in m)

| Place | Result | Reading |
|---|---|---|
| Utrecht Domplein | 43.7 / 50.6 | NAP ground of a few metres plus ~43 m geoid: ellipsoidal |
| Schiphol | 37.4 / 40.3 | ground is about 4 m below NAP: ellipsoidal |
| Vaalserberg (border) | **0.0** / 368.1 | areas outside NL are filled with 0, about 45 m or more too low |

**Consequence:** the PDOK DTM cannot be used as is near the border. It needs a mask of the Dutch boundary and a fill from the world terrain.

## PDOK Locatieserver

- `https://api.pdok.nl/bzk/locatieserver/search/v3_1/free?q=...` (tested, returns `centroide_ll` and `centroide_rd`). OpenAPI at `.../openapi.json`.
- Not verified: licence text, rate limits, required attribution. Searched again in phase 1: PDOK's newer Location API (`api.pdok.nl/kadaster/location-api/v1`) states CC BY 4.0, nothing was found for Locatieserver. Consider switching.

## Esri World Imagery

- Official route: an ArcGIS Location Platform API key.
- `https://ibasemaps-api.arcgis.com/arcgis/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}?token=...` answers "499 Token Required" without a key. Alternative: Basemap Styles service (`arcgis/imagery`).
- Pricing (from search results, not verified on the pricing page): 2 million basemap tiles per month free, then $0.15 per 1,000.
- Attribution: "Powered by Esri" plus the data providers. Item page currently lists `Esri, Vantor, Earthstar Geographics, and the GIS User Community`. Read it from the service at run time.
- Offline: not allowed. The item says the layer is not intended for exporting tiles.
- Not verified: rules on combining with other sources, local caching.

## Esri Wayback

- Catalogue: `https://s3-us-west-2.amazonaws.com/config.maptiles.arcgis.com/waybackconfig.json` (latest release seen: 2026-12-17).
- Library: `@esri/wayback-core` 2.0.0 (Apache-2.0, code only). `getMetadata` returns the capture date per location; use it, otherwise label as release date.
- Imagery falls under the Esri Master Agreement. We require the Esri key for Wayback too.

Checked 2026-12-26: tiles at `wayback.maptiles.arcgis.com/.../MapServer/tile/{release}/{z}/{y}/{x}` answer without a key (with a redirect to the release that holds them), `.../MapServer/tilemap/{release}/{z}/{y}/{x}` names that release, and the metadata service gives `SRC_DATE2`. PDOK years 2016-2026 are listed in its capabilities.

## EOX Sentinel-2 cloudless (keyless imagery)

- `https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/GoogleMapsCompatible/{z}/{y}/{x}.jpg`
- `s2cloudless_3857` is the **2016** layer, CC BY 4.0. Layers `s2cloudless-2017_3857` and later that were checked (2021, 2023, 2025) are CC BY-NC-SA 4.0; EOX states that for 2018-2025.
- Attribution: `EOxCloudless https://cloudless.eox.at by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2016)`
- About 10 m per pixel.

## Cesium ion

- Community plan ($0): individual use only, 15 GB streaming, 1,000 global imagery sessions and 1,000 Google Photorealistic root tiles a month.
- Show the Cesium ion logo and asset credits (CesiumJS does this).
- Do not combine ion's Bing assets with non-Bing imagery. We do not use them.
- Not verified: an official page stating World Terrain heights are WGS84 ellipsoidal. CesiumJS terrain works on the ellipsoid; confirm with a token in phase 0 or 1.

## AWS Terrain Tiles (keyless terrain)

- `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png`, height = R*256 + G + B/256 - 32768. CORS `*`.
- Raster, so it needs our own Cesium terrain provider plus a geoid model (EGM) to get ellipsoidal heights.
- Europe comes from EU-DEM, a surface model: buildings and trees are partly included (Domplein reads 13.6 m).
- Attribution: the per-source list in <https://github.com/tilezen/joerd/blob/master/docs/attribution.md>.
- Not verified: the exact vertical datum per source.

## Nominatim

- Policy: <https://operations.osmfoundation.org/policies/nominatim/>
- At most 1 request per second, counted over **all users of the app together**. No autocomplete. Identifying User-Agent or Referer. Show attribution (`© OpenStreetMap contributors`). Cache results.
- The app must be able to switch service without a software update, so the URL is a setting.
- The User-Agent must be set from Rust; a webview cannot set it.

## Place names (checked 2026-12-31)

- PDOK: `https://service.pdok.nl/brt/achtergrondkaart/wmts/v2_0/labels/EPSG:3857/{z}/{x}/{y}.png`, from the live capabilities. The older "Luchtfotolabels" service is gone (404).
- EOX asks for a link back to EOX::Maps with the attribution; the credit on screen has it.
- EOX: layer `overlay_bright_3857` from <https://tiles.maps.eox.at/wmts/1.0.0/WMTSCapabilities.xml>; tiles exist up to level 14 (z17 gives 404). The capabilities give the attribution; <https://maps.eox.at> offers the maps free with attribution.

## Routes (checked 2026-12-31)

- openrouteservice of HeiGIT. Terms: <https://account.heigit.org/info/tos>; free standard plan "free to use for everyone", 2000 directions a day and 40 a minute: <https://account.heigit.org/info/plans>; at most 50 waypoints: <https://giscience.github.io/openrouteservice/hosted-api-restrictions>.
- `POST https://api.heigit.org/openrouteservice/v2/directions/{driving-car|cycling-regular|foot-walking}/geojson`, key in the `Authorization` header (answers 401 without one).
- Attribution `© openrouteservice by HeiGIT | Data from OpenStreetMap`; results are CC BY-SA 4.0, so a saved route carries that line in its description.
- Each user makes their own account and key. Orbis never ships one.
- Not used any more: the OSRM server of FOSSGIS. Its full policy could not be read (bot protection).

## Google Photorealistic 3D Tiles (phase 7)

- Through Cesium ion with the user's token. Google Maps logo and data attributions on screen. No caching or offline.
- Cesium's usage guide: Google Maps Platform data may not be combined with a non-Google map. So this must be an exclusive mode that switches off other basemaps and terrain.
- Own 3D objects may be overlaid. Re-check the terms for search results (PDOK, Nominatim) on top before building it.

## Height references

| Source | Reference | Conversion to ellipsoid |
|---|---|---|
| PDOK DTM and buildings | ellipsoidal (ETRS89) | none |
| NAP values (e.g. AHN, user input) | NAP | NLGEO2018 geoid |
| KML `absolute` altitude | sea level, EGM96 | EGM96 geoid |
| Terrarium tiles | sea level | EGM geoid |
| Cesium World Terrain | ellipsoidal | none |

ETRS89 and WGS84 differ by under a metre in NL and are treated as equal.
