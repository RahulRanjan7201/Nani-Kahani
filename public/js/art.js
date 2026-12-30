import { scene, SCENE_NAMES } from './scenes.js';

// Pictures (scenes.js), line icons and the gift cloth. These are fixed
// strings written here, never story text, and are parsed as SVG (not
// innerHTML) so nothing from a story can become markup.

const C = { ink: '#1d3557', marigold: '#f2a900', pink: '#e5739b', leaf: '#4a8b3b', pale: '#cfe3f2', cream: '#fbf6ec', clay: '#b5651d' };
const S = (color = C.cream, w = 2) => `fill="none" stroke="${color}" stroke-width="${w}" stroke-dasharray="5 4" stroke-linecap="round"`;

const parser = new DOMParser();
function parseSvg(markup) {
  const doc = parser.parseFromString(markup, 'image/svg+xml');
  return document.importNode(doc.documentElement, true);
}

// A painted picture with a stitched edge. Pictures are decoration: the
// story text next to them is what screen readers read.
// `extra` is more fixed drawing on top of it (stage.js).
export function picture(name, extra) {
  return parseSvg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240" class="art" aria-hidden="true" focusable="false">${scene(name, extra)}</svg>`);
}

export const PICTURE_NAMES = SCENE_NAMES;

// Line icons, drawn to sit next to a word, never alone.
const ICONS = {
  home: '<path d="M3 11.5 12 4l9 7.500M5.500 10v10.500h13V10M10 20.500v-6h4v6"/>',
  shelf: '<path d="M4 4h4v16H4zM10 4h4v16h-4zM16 5l3.400-.900 3.400 14.800-3.400.900z"/>',
  hand: '<path d="M9 13V4.500a1.500 1.500 0 0 1 3 0V10l5.400 1.200a2 2 0 0 1 1.500 2.300L18 18a4 4 0 0 1-3.900 3h-2.400a4 4 0 0 1-3.200-1.600l-3.700-4.700a1.500 1.500 0 0 1 2.300-1.900z"/>',
  quilt: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M12 3v18M3 12h18" stroke-dasharray="2 2"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
  family: '<circle cx="8" cy="8" r="3"/><circle cx="17" cy="10" r="2.5"/><path d="M2 20c0-4 3-6 6-6s6 2 6 6M14 20c0-3 1.5-5 3-5s4 2 4 5"/>',
  send: '<path d="M3 11l18-8-7 18-3-7-8-3z"/><path d="M11 14l10-11"/>',
  check: '<path d="M4 12l5 5L20 6"/>',
  dot: '<circle cx="12" cy="12" r="8" stroke-dasharray="3 3"/>',
  star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
  next: '<path d="M9 5l7 7-7 7"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
  chat: '<path d="M4 20l1.5-4A8 8 0 1 1 9 19z"/><path d="M9 10.5c.5 2 2 3.5 4.5 4.5" />',
  video: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M10 9l5 3-5 3z"/>',
  play: '<path d="M7 4l13 8-13 8z"/>',
  pen: '<path d="M4 20l4-1L19 8l-3-3L5 16z"/><path d="M14 7l3 3"/>',
  speaker: '<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/>',
  phone: '<path d="M6 3h3l2 5-2.5 1.8a12 12 0 0 0 5.7 5.7L16 13l5 2v3a3 3 0 0 1-3 3A15 15 0 0 1 3 6a3 3 0 0 1 3-3z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>',
  pause: '<path d="M8 5v14M16 5v14" stroke-width="4"/>',
  camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  stop: '<rect x="6" y="6" width="12" height="12" rx="2"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  unlink: '<path d="M9 15l-2 2a3 3 0 0 1-4-4l3-3a3 3 0 0 1 4 0M15 9l2-2a3 3 0 0 1 4 4l-3 3a3 3 0 0 1-4 0M4 4l16 16"/>',
  shield: '<path d="M12 3l8 3v5.500c0 5-3.400 8-8 9.500-4.600-1.500-8-4.500-8-9.500V6z"/><path d="M8.500 12l2.500 2.500 4.500-5"/>',
  wifi: '<path d="M2 9a15 15 0 0 1 20 0M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0"/><circle cx="12" cy="19.5" r="1"/><path d="M3 3l18 18"/>',
  words: '<path d="M4 5h7a2 2 0 0 1 2 2v13a2 2 0 0 0-2-2H4zM20 5h-5a2 2 0 0 0-2 2v13a2 2 0 0 1 2-2h5z"/>',
  quiz: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.6 2.2c-.8.4-1.1.9-1.1 1.8M12 16.8v.1"/>',
  install: '<rect x="6" y="2" width="12" height="20" rx="2"/><path d="M12 6v8M9 11l3 3 3-3M10.5 18.5h3"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
};

export function icon(name, cls = '') {
  return parseSvg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" class="icon ${cls}" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONS[name] || ''}</svg>`);
}

// A folded cloth patch for the gift screen. The top flap opens on tap.
export function giftPatch(name) {
  const wrap = document.createElement('div');
  wrap.className = 'gift-patch';
  const inside = document.createElement('div');
  inside.className = 'gift-inside';
  inside.append(picture(name));
  const flap = parseSvg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" class="gift-flap" aria-hidden="true" focusable="false">
    <rect width="120" height="120" fill="${C.pink}"/>
    <path d="M0 0 L60 54 L120 0" fill="${C.marigold}"/><path d="M8 4 L60 48 L112 4" ${S(C.ink)}/>
    <rect x="5" y="5" width="110" height="110" rx="3" ${S(C.cream)}/>
    <g transform="translate(60 84)"><g fill="${C.cream}"><ellipse rx="6" ry="12" transform="translate(0 -11)"/><ellipse rx="6" ry="12" transform="rotate(72) translate(0 -11)"/><ellipse rx="6" ry="12" transform="rotate(144) translate(0 -11)"/><ellipse rx="6" ry="12" transform="rotate(216) translate(0 -11)"/><ellipse rx="6" ry="12" transform="rotate(288) translate(0 -11)"/></g>
    <circle r="7" fill="${C.marigold}"/><circle r="15" ${S(C.ink, 1.5)}/></g></svg>`);
  wrap.append(inside, flap);
  return wrap;
}

export const COLORS = C;
