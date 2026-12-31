/**
 * Orbis' own icons on a 24 by 24 field: a line in the colour of the text, with the thing the icon
 * is about filled (class "g"): softly, or in the colour the item has on the globe.
 */
const g = 'class="g"';
const ICONS = {
  search: `<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21"/><path ${g} d="M10.5 7l1 2.5 2.5 1-2.5 1-1 2.5-1-2.5L7 10.5l2.5-1z"/>`,
  places: `<path d="M4 7h9M4 12h7M4 17h9"/><path ${g} d="M18 6.5a3 3 0 0 1 3 3c0 2.2-3 5.5-3 5.5s-3-3.3-3-5.5a3 3 0 0 1 3-3z"/>`,
  layers: `<path d="m4 12 8 4 8-4M4 16l8 4 8-4"/><path ${g} d="M12 3l8 4.5-8 4.5-8-4.5z"/>`,
  settings: `<path d="M4 7h16M4 17h16"/><circle ${g} cx="9" cy="7" r="3"/><circle ${g} cx="15" cy="17" r="3"/>`,
  open: `<path d="M3 18V6h6l2 2h8v3"/><path d="M3 18l3-7h15l-3 7z"/><path ${g} d="M12 12.5l3 3H9z"/>`,
  newFolder: `<path d="M3 19V5h6l2 2h10v12z"/><path ${g} d="M11 10h2v2.5h2.5v2H13V17h-2v-2.5H8.5v-2H11z"/>`,
  save: `<path d="M5 4h11l3 3v13H5z"/><path d="M8 4v5h7V4"/><rect ${g} x="8" y="13" width="8" height="5" rx="1"/>`,
  saveAs: `<path d="M11 20H5V4h11l3 3v4M8 4v5h7V4"/><path ${g} d="M13 21l1-3.5 5.5-5.5 2.5 2.5-5.5 5.5z"/>`,
  properties: `<path d="M5 4h14v16H5zM11 9h5M11 15h5"/><circle ${g} cx="8" cy="9" r="1.6"/><circle ${g} cx="8" cy="15" r="1.6"/>`,
  copy: `<path d="M15 5V4H5v12h1"/><rect x="9" y="8" width="11" height="13" rx="2"/><path ${g} d="M12 13h5v2h-5z"/>`,
  paste: `<path d="M9 5H6v16h12V5h-3"/><rect ${g} x="9" y="3" width="6" height="4" rx="1"/><path d="M9 12h6M9 16h4"/>`,
  delete: `<path d="M6 8l1 13h10l1-13M10 11v6M14 11v6"/><path ${g} d="M4 5h5V3h6v2h5v2H4z"/>`,
  placemark: `<path d="M12 21s-6-6.5-6-11a6 6 0 0 1 12 0c0 4.5-6 11-6 11z"/><circle ${g} cx="12" cy="10" r="2.5"/>`,
  path: `<path d="M5 18 10 9l5 5 4-8"/><circle ${g} cx="5" cy="18" r="2.5"/><circle ${g} cx="19" cy="6" r="2.5"/>`,
  polygon: `<path d="M12 4 20 10l-3 9H7l-3-9z"/><circle ${g} cx="12" cy="4" r="2.5"/><circle ${g} cx="20" cy="10" r="2"/><circle ${g} cx="4" cy="10" r="2"/>`,
  overlay: `<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m4 17 5-5 4 4 3-3 4 4"/><circle ${g} cx="15.5" cy="9" r="2"/>`,
  screen: `<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M9 21h6M12 17v4"/><path ${g} d="M6 7h6v4H6z"/>`,
  link: `<path d="M10 14l4-4M9 9 6.5 11.5a4 4 0 0 0 5.7 5.7L14 15.5M15 15l2.5-2.5a4 4 0 0 0-5.7-5.7L10 8.500"/><circle ${g} cx="12" cy="12" r="1.8"/>`,
  multi: `<path d="M4 14h8v7H4z"/><path d="M14 20l6-9"/><circle ${g} cx="9" cy="7" r="3.5"/>`,
  unknown: `<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-1 .5-1 1.2-1 2.2"/><circle ${g} cx="12" cy="17.500" r="1.3"/>`,
  folder: `<path d="M3 19V5h6l2 2h10v12z"/><path ${g} d="M5 10h14v2H5z"/>`,
  file: `<path d="M6 3h8l4 4v14H6z"/><path ${g} d="M14 3l4 4h-4z"/>`,
  tour: `<rect x="3" y="5" width="18" height="14" rx="2"/><path ${g} d="M10 9l6 3-6 3z"/>`,
  undo: `<path d="M8 8h7a5 5 0 0 1 0 10H9"/><path ${g} d="M3 8l6-4.5v9z"/>`,
  redo: `<path d="M16 8H9a5 5 0 0 0 0 10h6"/><path ${g} d="M21 8l-6-4.5v9z"/>`,
  ruler: `<path d="M3 16 16 3l5 5L8 21zM7 12l2 2M10 9l3 3M13 6l2 2"/><circle ${g} cx="7.5" cy="17" r="1.5"/>`,
  time: `<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5"/><path ${g} d="M11 11l6 3.5-1 1.7-6-3.2z"/>`,
  names: `<path d="M12 21s-6-5.500-6-10.500a6 6 0 0 1 12 0c0 5-6 10.500-6 10.500z"/><path ${g} d="M9 8h6v1.800h-2.100V14h-1.800V9.800H9z"/>`,
  hide: `<path d="M3 12s3.500-6 9-6 9 6 9 6-3.500 6-9 6-9-6-9-6zM4 20 20 4"/>`,
  fullScreen: `<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/><path ${g} d="M12 8.5l3.5 3.5-3.5 3.5L8.5 12z"/>`,
  photos: `<path d="M3 6h18v12H3zM3 12h7v6M10 12l4-6M14 12h7"/><path ${g} d="M13 13h7v4h-7z"/>`,
  buildings: `<path d="M3 20h18M5 20V9l6-3v14"/><path ${g} d="M13 20V8l6 3v9z"/>`,
  terrain: `<path d="M2 19 9 7l4 7 3-4 6 9z"/><path ${g} d="M9 7l2.3 4-2.3-1.2L6.7 11z"/>`,
  north: `<circle cx="12" cy="12" r="9"/><path ${g} d="M12 4.5 15 12H9z"/><path d="M9 12l3 7.5 3-7.5"/>`,
  needle: `<path class="n" d="M12 2.500 16 12H8z"/><path class="s" d="M12 21.500 8 12h8z"/>`,
  zoomIn: `<path d="M12 5v14M5 12h14"/>`,
  zoomOut: `<path d="M5 12h14"/>`,
  visible: `<path d="M3 12s3.5-6 9-6 9 6 9 6-3.5 6-9 6-9-6-9-6z"/><circle ${g} cx="12" cy="12" r="2.8"/>`,
  partly: `<path d="M3 12s3.5-6 9-6 9 6 9 6-3.5 6-9 6-9-6-9-6z"/><path ${g} d="M12 9.2a2.8 2.8 0 0 0 0 5.6z"/>`,
  hidden: `<path d="M4 4l16 16M9.5 6.4C16 4.5 21 12 21 12l-2.5 3M6 8.5 3 12s4 7.5 10 5.8"/>`,
  collapse: `<path d="m14 7-5 5 5 5"/>`,
  earlier: `<path d="m14 7-5 5 5 5"/>`,
  later: `<path d="m10 7 5 5-5 5"/>`,
  closed: `<path d="m10 7 5 5-5 5"/>`,
  opened: `<path d="m7 10 5 5 5-5"/>`,
  close: `<path d="M6 6l12 12M18 6 6 18"/>`,
  play: `<path ${g} d="M8 5l11 7-11 7z"/>`,
};

export type IconName = keyof typeof ICONS;

export function Icon({ name }: { name: IconName }) {
  // Our own fixed drawings, never anything from a file.
  return <svg className="icon" viewBox="0 0 24 24" aria-hidden dangerouslySetInnerHTML={{ __html: ICONS[name] }} />;
}
