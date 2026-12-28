import { choicePictures } from './choice-art.js';

// Sujani quilt pictures: flat cut-cloth shapes with running stitches.
// These are fixed strings written here, never story text, and are parsed
// as SVG (not innerHTML) so nothing from a story can become markup.

const C = { ink: '#1d3557', marigold: '#f2a900', pink: '#e5739b', leaf: '#4a8b3b', pale: '#cfe3f2', cream: '#fbf6ec', clay: '#b5651d' };
const S = (color = C.cream, w = 2) => `fill="none" stroke="${color}" stroke-width="${w}" stroke-dasharray="5 4" stroke-linecap="round"`;

const PICTURES = {
  home: { bg: C.pale, body: `
    <path d="M24 60 L60 28 L96 60 Z" fill="${C.pink}"/><path d="M30 58 L60 33 L90 58" ${S()}/>
    <rect x="32" y="58" width="56" height="40" fill="${C.marigold}"/><rect x="37" y="63" width="46" height="30" ${S(C.ink)}/>
    <rect x="52" y="72" width="16" height="26" fill="${C.ink}"/><circle cx="40" cy="70" r="5" fill="${C.leaf}"/>` },
  tree: { bg: C.cream, body: `
    <rect x="54" y="62" width="12" height="38" fill="${C.clay}"/><path d="M60 66 L60 98" ${S(C.cream)}/>
    <circle cx="60" cy="44" r="26" fill="${C.leaf}"/><circle cx="38" cy="58" r="14" fill="${C.leaf}"/><circle cx="82" cy="58" r="14" fill="${C.leaf}"/>
    <circle cx="60" cy="44" r="19" ${S()}/><circle cx="52" cy="40" r="4" fill="${C.marigold}"/><circle cx="70" cy="52" r="4" fill="${C.marigold}"/><circle cx="40" cy="60" r="3.5" fill="${C.pink}"/>` },
  river: { bg: C.leaf, body: `
    <path d="M0 50 Q30 38 60 50 T120 50 V90 Q90 102 60 90 T0 90 Z" fill="${C.pale}"/>
    <path d="M8 62 Q30 54 52 62 T96 62" ${S(C.ink)}/><path d="M24 78 Q46 70 68 78 T112 78" ${S(C.ink)}/>
    <path d="M70 66 q10 -8 20 0 q-10 8 -20 0 l-6 -5 v10 z" fill="${C.pink}"/>` },
  sun: { bg: C.pale, body: `
    <g fill="${C.pink}"><path d="M60 14 l6 16 h-12z"/><path d="M60 106 l6 -16 h-12z"/><path d="M14 60 l16 -6 v12z"/><path d="M106 60 l-16 -6 v12z"/>
    <path d="M27 27 l15 7 -8 8z"/><path d="M93 93 l-15 -7 8 -8z"/><path d="M93 27 l-7 15 -8 -8z"/><path d="M27 93 l7 -15 8 8z"/></g>
    <circle cx="60" cy="60" r="24" fill="${C.marigold}"/><circle cx="60" cy="60" r="17" ${S(C.ink)}/>` },
  moon: { bg: C.ink, body: `
    <path d="M70 22 A36 36 0 1 0 98 78 A28 28 0 1 1 70 22 Z" fill="${C.marigold}"/>
    <path d="M64 32 A27 27 0 1 0 88 80" ${S(C.ink)}/>
    <g fill="${C.cream}"><circle cx="86" cy="34" r="3"/><circle cx="98" cy="52" r="2"/><circle cx="26" cy="28" r="2.5"/></g>` },
  cow: { bg: C.leaf, body: `
    <rect x="26" y="48" width="58" height="32" rx="12" fill="${C.cream}"/><rect x="31" y="53" width="48" height="22" rx="8" ${S(C.ink)}/>
    <circle cx="44" cy="60" r="5" fill="${C.ink}"/><circle cx="66" cy="68" r="4" fill="${C.ink}"/>
    <rect x="80" y="38" width="22" height="24" rx="8" fill="${C.cream}"/><path d="M82 38 l-4 -8 M100 38 l4 -8" stroke="${C.marigold}" stroke-width="4" stroke-linecap="round"/>
    <circle cx="88" cy="48" r="2" fill="${C.ink}"/><circle cx="96" cy="48" r="2" fill="${C.ink}"/>
    <g fill="${C.cream}"><rect x="32" y="78" width="7" height="18"/><rect x="70" y="78" width="7" height="18"/></g>` },
  bird: { bg: C.pale, body: `
    <path d="M30 66 Q40 36 74 44 Q94 50 92 66 Q84 86 52 84 Q34 82 30 66 Z" fill="${C.pink}"/>
    <path d="M40 66 Q48 46 72 52" ${S()}/><path d="M50 62 Q62 52 78 62 Q66 76 50 62 Z" fill="${C.leaf}"/>
    <path d="M92 58 l12 4 -12 4 z" fill="${C.marigold}"/><circle cx="82" cy="56" r="3" fill="${C.ink}"/>
    <path d="M52 84 v12 M62 84 v12" stroke="${C.ink}" stroke-width="3" stroke-linecap="round"/>` },
  kite: { bg: C.pale, body: `
    <path d="M60 14 L90 50 L60 86 L30 50 Z" fill="${C.marigold}"/><path d="M60 14 L60 86 M30 50 L90 50" stroke="${C.pink}" stroke-width="5"/>
    <path d="M60 22 L84 50 L60 78 L36 50 Z" ${S(C.ink)}/>
    <path d="M60 86 q-10 8 0 14 q10 6 -2 14" ${S(C.ink, 2.5)}/><path d="M54 98 l-8 -4 v8z M64 108 l8 -4 v8z" fill="${C.pink}"/>` },
  food: { bg: C.pink, body: `
    <circle cx="60" cy="60" r="40" fill="${C.pale}"/><circle cx="60" cy="60" r="34" ${S(C.ink)}/>
    <circle cx="44" cy="46" r="11" fill="${C.marigold}"/><circle cx="76" cy="46" r="11" fill="${C.leaf}"/><circle cx="60" cy="76" r="15" fill="${C.cream}"/>
    <circle cx="60" cy="76" r="10" ${S(C.clay)}/>` },
  diya: { bg: C.ink, body: `
    <path d="M60 22 Q74 42 60 56 Q46 42 60 22 Z" fill="${C.marigold}"/><path d="M60 32 Q66 44 60 50 Q54 44 60 32 Z" fill="${C.pink}"/>
    <path d="M24 64 H96 Q90 92 60 92 Q30 92 24 64 Z" fill="${C.clay}"/><path d="M32 70 H88 Q82 86 60 86 Q38 86 32 70 Z" ${S()}/>
    <circle cx="46" cy="76" r="3" fill="${C.marigold}"/><circle cx="60" cy="78" r="3" fill="${C.marigold}"/><circle cx="74" cy="76" r="3" fill="${C.marigold}"/>` },
  mango: { bg: C.leaf, body: `
    <path d="M62 30 Q96 30 92 66 Q88 98 58 96 Q28 94 32 66 Q36 46 62 30 Z" fill="${C.marigold}"/>
    <path d="M60 40 Q84 42 82 66 Q80 86 58 86" ${S(C.ink)}/>
    <path d="M62 30 Q66 14 80 12 Q78 28 62 30 Z" fill="${C.pale}"/><path d="M62 30 v-8" stroke="${C.clay}" stroke-width="4" stroke-linecap="round"/>
    <circle cx="46" cy="56" r="5" fill="${C.pink}"/>` },
  rain: { bg: C.cream, body: `
    <path d="M28 56 Q26 36 46 38 Q52 22 70 28 Q88 26 90 44 Q104 48 96 60 H34 Q24 60 28 56 Z" fill="${C.pale}"/>
    <path d="M36 54 Q34 42 48 44 Q54 32 68 36 Q82 34 84 48" ${S(C.ink)}/>
    <g fill="${C.ink}"><path d="M40 72 q4 8 0 10 q-4 -2 0 -10z"/><path d="M60 68 q4 8 0 10 q-4 -2 0 -10z"/><path d="M80 72 q4 8 0 10 q-4 -2 0 -10z"/>
    <path d="M50 88 q4 8 0 10 q-4 -2 0 -10z"/><path d="M70 88 q4 8 0 10 q-4 -2 0 -10z"/></g>` },
};

const parser = new DOMParser();
function parseSvg(markup) {
  const doc = parser.parseFromString(markup, 'image/svg+xml');
  return document.importNode(doc.documentElement, true);
}

// A cut-cloth picture with a stitched edge. Pictures are decoration: the
// story text next to them is what screen readers read.
Object.assign(PICTURES, choicePictures(C, S));

export function picture(name) {
  const p = PICTURES[name] || PICTURES.home;
  return parseSvg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" class="art" aria-hidden="true" focusable="false">
    <rect width="120" height="120" fill="${p.bg}"/>${p.body}
    <rect x="5" y="5" width="110" height="110" rx="3" ${S(p.bg === C.cream || p.bg === C.pale ? C.ink : C.cream, 2)}/></svg>`);
}

export const PICTURE_NAMES = Object.keys(PICTURES);

// Line icons, drawn to sit next to a word, never alone.
const ICONS = {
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
  play: '<path d="M7 4l13 8-13 8z"/>',
  pen: '<path d="M4 20l4-1L19 8l-3-3L5 16z"/><path d="M14 7l3 3"/>',
  speaker: '<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/>',
  phone: '<path d="M6 3h3l2 5-2.5 1.8a12 12 0 0 0 5.7 5.7L16 13l5 2v3a3 3 0 0 1-3 3A15 15 0 0 1 3 6a3 3 0 0 1 3-3z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>',
  pause: '<path d="M8 5v14M16 5v14" stroke-width="4"/>',
  stop: '<rect x="6" y="6" width="12" height="12" rx="2"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  unlink: '<path d="M9 15l-2 2a3 3 0 0 1-4-4l3-3a3 3 0 0 1 4 0M15 9l2-2a3 3 0 0 1 4 4l-3 3a3 3 0 0 1-4 0M4 4l16 16"/>',
  wifi: '<path d="M2 9a15 15 0 0 1 20 0M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0"/><circle cx="12" cy="19.5" r="1"/><path d="M3 3l18 18"/>',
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
