// The picture of a page, come alive. The model picks names from four short
// lists (PLAY in lesson.js); everything that moves or sounds is drawn and
// made here. A name that does not suit the picture is swapped for one that
// does, so a parrot never flies through a kitchen.
import { picture } from './art.js';
import { el } from './ui.js';

export const PLAY = {
  move: ['none', 'bird', 'parrot', 'butterfly', 'kite', 'balloon', 'lantern', 'fish'],
  air: ['none', 'stars', 'fireflies', 'rain', 'snow', 'leaves', 'petals', 'sparkles', 'sunrays'],
  sound: ['none', 'birds', 'water', 'rain', 'wind', 'bells', 'train', 'drum', 'night'],
  camera: ['still', 'closer', 'left', 'right', 'float'],
};

// What suits which kind of picture.
const SUITS = {
  day: { move: ['none', 'bird', 'parrot', 'butterfly', 'kite', 'balloon'], air: ['none', 'leaves', 'petals', 'sparkles', 'sunrays', 'rain', 'snow'] },
  water: { move: ['none', 'fish', 'bird', 'parrot', 'butterfly', 'kite', 'balloon'], air: ['none', 'leaves', 'petals', 'sparkles', 'sunrays', 'rain', 'snow'] },
  wet: { move: ['none'], air: ['rain'] },
  dark: { move: ['none', 'lantern'], air: ['none', 'stars', 'fireflies', 'sparkles', 'snow', 'petals'] },
  inside: { move: ['none', 'butterfly'], air: ['none', 'sparkles', 'petals'] },
};
// Each picture: its kind, and what it does when nobody chose (move, air,
// sound, camera). Older stories and the sample use these.
const HOUSE = {
  home: ['day', 'bird', 'leaves', 'birds', 'closer'], tree: ['day', 'bird', 'leaves', 'birds', 'closer'], river: ['water', 'fish', 'none', 'water', 'left'],
  sun: ['day', 'bird', 'sunrays', 'birds', 'float'], moon: ['dark', 'none', 'stars', 'night', 'closer'], cow: ['day', 'butterfly', 'petals', 'bells', 'closer'],
  bird: ['day', 'butterfly', 'leaves', 'birds', 'float'], kite: ['day', 'balloon', 'none', 'wind', 'float'], food: ['inside', 'none', 'sparkles', 'bells', 'closer'],
  diya: ['dark', 'none', 'fireflies', 'bells', 'closer'], mango: ['inside', 'butterfly', 'sparkles', 'birds', 'closer'], rain: ['wet', 'none', 'rain', 'rain', 'still'],
  elephant: ['day', 'butterfly', 'leaves', 'drum', 'closer'], parrot: ['day', 'butterfly', 'leaves', 'birds', 'float'], girl: ['day', 'butterfly', 'petals', 'birds', 'closer'],
  boy: ['day', 'bird', 'none', 'birds', 'closer'], grandmother: ['inside', 'none', 'sparkles', 'bells', 'closer'], cloud: ['wet', 'none', 'rain', 'rain', 'float'],
  village: ['day', 'bird', 'none', 'birds', 'right'], train: ['day', 'bird', 'none', 'train', 'left'], mango_garden: ['day', 'parrot', 'leaves', 'birds', 'right'],
  fair: ['dark', 'lantern', 'sparkles', 'drum', 'closer'], moonlit_roof: ['dark', 'lantern', 'stars', 'night', 'closer'], finds_lost: ['day', 'none', 'sparkles', 'bells', 'closer'],
  makes_friend: ['day', 'butterfly', 'petals', 'bells', 'closer'], helps: ['day', 'butterfly', 'sparkles', 'bells', 'closer'], shares: ['day', 'bird', 'petals', 'bells', 'closer'],
  tries_again: ['day', 'butterfly', 'none', 'drum', 'closer'], festival: ['dark', 'lantern', 'sparkles', 'drum', 'closer'], surprise: ['inside', 'none', 'sparkles', 'bells', 'closer'],
  sample_title: ['inside', 'butterfly', 'sparkles', 'bells', 'closer'], sample_roof: ['day', 'bird', 'none', 'birds', 'right'], sample_wind: ['day', 'none', 'leaves', 'wind', 'left'],
  sample_stuck: ['day', 'parrot', 'leaves', 'birds', 'closer'], sample_mangoes: ['day', 'butterfly', 'petals', 'bells', 'closer'],
};
// Two of the same thing on one page looks like a mistake.
const TWIN = { bird: 'bird', kite: 'kite', parrot: 'parrot', boy: 'kite', sample_title: 'kite', sample_roof: 'kite', sample_wind: 'kite', sample_stuck: 'kite', sample_mangoes: 'kite' };

export function direct(name, play) {
  const [kind, move, air, sound, camera] = HOUSE[name] || HOUSE.home;
  const usual = { move, air, sound, camera };
  const asked = play && typeof play === 'object' ? play : {};
  const out = {};
  for (const k of Object.keys(PLAY)) {
    const can = SUITS[kind][k] || PLAY[k];
    out[k] = PLAY[k].includes(asked[k]) && can.includes(asked[k]) && !(k === 'move' && TWIN[name] === asked[k]) ? asked[k] : usual[k];
  }
  return out;
}

// ---- drawings that cross the picture ----
const flyer = (tail, body, wing, beak) => `<g class="mv mv-fly"><g class="mv-bob"><path d="M-14 0 L-34 -7 L-31 2 L-36 9 Z" fill="${tail}"/><ellipse rx="18" ry="10" fill="${body}"/><circle cx="16" cy="-7" r="8" fill="${body}"/><path d="M23 -9 L33 -5 L23 -2 Z" fill="${beak}"/><circle cx="18" cy="-8" r="1.900" fill="#20140c"/><path class="mv-flap" d="M-9 -4 Q-14 -32 6 -30 Q12 -14 8 -3 Z" fill="${wing}"/></g></g>`;
const MOVES = {
  bird: () => flyer('#29577f', '#58a9dc', '#2f6f9f', '#f2a23a'),
  parrot: () => flyer('#1f6fa0', '#55b54c', '#25733a', '#d8352f'),
  butterfly: () => `<g class="mv mv-flutter"><g class="mv-bob"><g class="mv-wing"><path d="M0 0 Q-24 -26 -25 -6 Q-24 6 0 0 Z M0 0 Q24 -26 25 -6 Q24 6 0 0 Z" fill="#f2992b"/><path d="M0 0 Q-20 4 -15 16 Q-5 18 0 2 Z M0 0 Q20 4 15 16 Q5 18 0 2 Z" fill="#e5739b"/><g fill="#fff6dc"><circle cx="-17" cy="-8" r="2.600"/><circle cx="17" cy="-8" r="2.600"/></g></g><path d="M0 -9 V12 M0 -9 l-5 -8 M0 -9 l5 -8" fill="none" stroke="#3b2314" stroke-width="2.600" stroke-linecap="round"/></g></g>`,
  kite: () => `<g class="mv mv-soar"><g class="mv-bob"><path d="M0 -24 L17 0 L0 26 L-17 0 Z" fill="#d63a5b"/><path d="M0 -24 L17 0 H-17 Z" fill="#ffd25e"/><path d="M0 -24 V26 M-17 0 H17" stroke="#6b3f1d" stroke-width="1.600"/><path d="M0 26 q8 10 0 20 q-8 10 2 20" fill="none" stroke="#fff" stroke-width="2"/></g></g>`,
  balloon: () => `<g class="mv mv-rise"><g class="mv-bob"><path d="M0 20 q7 14 0 26 q-6 12 2 24" fill="none" stroke="#fff" stroke-width="1.800"/><ellipse rx="17" ry="21" fill="#e5739b"/><path d="M-4 20 L4 20 L0 25 Z" fill="#b93565"/><ellipse cx="-6" cy="-8" rx="4" ry="7" fill="#fff" opacity=".6"/></g></g>`,
  lantern: () => [0, 1, 2].map((i) => `<g class="mv mv-rise mv-${i}"><g class="mv-bob"><circle r="26" fill="#ffc24a" opacity=".22"/><path d="M-10 -14 H10 L14 10 Q0 16 -14 10 Z" fill="#ff9d2e"/><path d="M-6 -12 H6 L8 9 Q0 12 -8 9 Z" fill="#ffe27a"/></g></g>`).join(''),
  fish: () => `<g class="mv mv-leap"><path d="M-12 0 L-26 -9 L-24 0 L-26 9 Z" fill="#d9661c"/><ellipse rx="16" ry="9" fill="#f9a92a"/><path d="M-4 -7 Q2 -17 8 -6 Z" fill="#d9661c"/><circle cx="9" cy="-2" r="2" fill="#20140c"/></g><g class="mv mv-ring" fill="none" stroke="#fff" stroke-width="2.400"><ellipse cx="118" cy="214" rx="17" ry="5"/></g>`,
};

// ---- small things all over the picture: [x, y] of each ----
const star4 = (r) => `<path d="M0 ${-r} Q${r * 0.18} ${-r * 0.18} ${r} 0 Q${r * 0.18} ${r * 0.18} 0 ${r} Q${-r * 0.18} ${r * 0.18} ${-r} 0 Q${-r * 0.18} ${-r * 0.18} 0 ${-r} Z"/>`;
const spots = [[34, 44], [92, 26], [150, 40], [206, 30], [60, 92], [186, 86], [28, 142], [212, 138], [118, 60], [150, 122]];
const many = (n, how, body) => Array.from({ length: n }, (_, i) => `<g transform="translate(${spots[i % spots.length][0]} ${how.startsWith('fall') ? 0 : spots[i % spots.length][1]})"><g class="air air-${how} air-${i % 5}">${body(i)}</g></g>`).join('');
const AIR = {
  stars: () => `<g fill="#fff6c8">${many(10, 'twinkle', (i) => star4(5 + (i % 3) * 3))}</g>`,
  sparkles: () => `<g fill="#fff3b0" stroke="#e8a21c" stroke-width="1">${many(9, 'twinkle', (i) => star4(6 + (i % 3) * 3))}</g>`,
  fireflies: () => many(10, 'wander', () => '<circle r="8" fill="#ffe27a" opacity=".3"/><circle r="3" fill="#fff6b8"/>'),
  rain: () => `<g stroke="#e6f4fb" stroke-width="2.600" stroke-linecap="round">${many(10, 'fall air-quick', () => '<path d="M0 0 l-4 14"/>')}</g>`,
  snow: () => `<g fill="#fff">${many(10, 'fall', (i) => `<circle r="${2.6 + (i % 3)}"/>`)}</g>`,
  leaves: () => many(7, 'fall', (i) => `<path d="M0 0 Q9 -9 18 0 Q9 8 0 0 Z" fill="${['#6da352', '#e8b32c', '#d9801c'][i % 3]}"/>`),
  petals: () => many(8, 'fall', (i) => `<path d="M0 0 Q3 -9 10 -6 Q12 3 0 0 Z" fill="${['#f36b9a', '#ffc3d6', '#ffd25e'][i % 3]}"/>`),
  sunrays: () => `<g class="air air-rays" fill="#fff3b0">${[-34, -16, 2, 20, 38].map((r) => `<path transform="rotate(${r} 204 -10)" d="M200 -10 L176 270 H226 Z"/>`).join('')}</g>`,
};
const BADGE = `<g class="tap-star"><circle cx="207" cy="207" r="19" fill="#fffaf0" stroke="#1d3557" stroke-width="2.400"/><g transform="translate(207 207)" fill="#f2a900" stroke="#1d3557" stroke-width="1.600" stroke-linejoin="round"><path d="M0 -12 L3.500 -4.600 L11.600 -3.600 L5.600 2 L7.200 10 L0 6 L-7.200 10 L-5.600 2 L-11.600 -3.600 L-3.500 -4.600 Z"/></g></g>`;

// ---- a surprise for each tap, a different one every time ----
const heart = '<path d="M0 8 Q-15 -3 -10 -10 Q-5 -15 0 -8 Q5 -15 10 -10 Q15 -3 0 8 Z"/>';
const rising = (body) => [[40, 0], [76, 2], [112, 1], [148, 3], [184, 0], [58, 3], [130, 4], [204, 2]].map(([x, d], i) => `<g transform="translate(${x} 232)"><g class="wow-rise wow-${d}">${body(i)}</g></g>`).join('');
export const WOW = {
  rainbow: () => ['#e64d5a', '#f2992b', '#ffd25e', '#5fb760', '#4f97cf', '#9b6fc4'].map((c, i) => `<path class="wow-arc wow-${i}" pathLength="100" d="M${14 + i * 8} 190 A${106 - i * 8} ${112 - i * 8} 0 0 1 ${226 - i * 8} 190" fill="none" stroke="${c}" stroke-width="8.500"/>`).join(''),
  bubbles: () => rising((i) => `<circle r="${9 + (i % 3) * 4}" fill="#dff3fb" fill-opacity=".35" stroke="#fff" stroke-width="2"/><path d="M-4 -5 q3 -4 7 -3" fill="none" stroke="#fff" stroke-width="2.400" stroke-linecap="round"/>`),
  hearts: () => rising((i) => `<g fill="${['#e5739b', '#ff8fab', '#ffd25e'][i % 3]}" stroke="#fff" stroke-width="1.200">${heart}</g>`),
  fireworks: () => [[64, 62, '#ffd76a'], [176, 54, '#ff8fab'], [120, 100, '#8fe0d0']].map(([x, y, c], k) => `<g transform="translate(${x} ${y})"><g class="wow-boom wow-${k * 2}" stroke="${c}" stroke-width="4" stroke-linecap="round">${Array.from({ length: 12 }, (_, i) => `<path transform="rotate(${i * 30})" d="M0 -14 V${i % 2 ? -34 : -44}"/>`).join('')}</g></g>`).join(''),
  comet: () => '<g class="wow-comet"><path d="M0 0 L-70 -26 L-62 -34 Z" fill="#fff6c8" opacity=".7"/><g fill="#ffe27a" stroke="#fff" stroke-width="1.500"><path d="M0 -12 L3.500 -4.600 L11.600 -3.600 L5.600 2 L7.200 10 L0 6 L-7.200 10 L-5.600 2 L-11.600 -3.600 L-3.500 -4.600 Z"/></g></g>',
};
export const SURPRISES = { day: ['rainbow', 'bubbles', 'hearts'], water: ['rainbow', 'bubbles', 'hearts'], wet: ['rainbow', 'bubbles', 'hearts'], dark: ['fireworks', 'comet', 'hearts'], inside: ['hearts', 'bubbles'] };

// Any other picture that comes alive for a moment: no visitors, no tap.
export function lively(node, ms = HELLO) {
  node.classList.add('stage', 'cam-closer', 'live');
  setTimeout(() => node.classList.remove('live'), ms);
  return node;
}

// Moves for a moment by itself, for longer after a tap, and for as long as a
// voice is reading. Then it rests, so nothing keeps moving next to the words.
export const HELLO = 4800;
const TAPPED = 9000;

export function createStage(name, play, { label, speaking, onTap }) {
  const chosen = direct(name, play);
  const wows = SURPRISES[(HOUSE[name] || HOUSE.home)[0]];
  let taps = 0;
  const extra = (AIR[chosen.air]?.() || '') + (MOVES[chosen.move]?.() || '') + wows.map((w) => `<g class="wow wow-${w}">${WOW[w]()}</g>`).join('') + BADGE;
  const node = el('button', { type: 'button', class: `big-pic stage cam-${chosen.camera}`, 'aria-label': label }, picture(name, extra));
  Object.assign(node.dataset, chosen);
  let until = 0;
  let timer;
  const paint = () => node.classList.toggle('live', Date.now() < until || Boolean(speaking()));
  const wake = (ms) => {
    until = Math.max(until, Date.now() + ms);
    clearTimeout(timer);
    timer = setTimeout(paint, until - Date.now() + 20);
    paint();
  };
  node.addEventListener('click', (e) => {
    wake(TAPPED);
    node.classList.remove('hey');
    node.querySelector('.wow.on')?.classList.remove('on');
    void node.offsetWidth; // so the little jump starts again
    node.classList.add('hey');
    node.querySelector(`.wow-${wows[taps++ % wows.length]}`).classList.add('on');
    // Where the finger was; the middle for a keyboard.
    onTap(chosen, e.detail ? { x: e.clientX, y: e.clientY } : null);
  });
  wake(HELLO);
  return { node, paint };
}
