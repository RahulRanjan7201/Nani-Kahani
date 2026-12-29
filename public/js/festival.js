// Which festival is near, and a picture to say so while the app opens. All of
// it is decided on this phone: from its own date, the region the family chose,
// or else the language they use. The app never asks where anyone is.
import { picture } from './art.js';
import { lively } from './stage.js';
import { el, reducedMotion } from './ui.js';
import { t, getLang } from './i18n.js';
import * as store from './store.js';

export const REGIONS = ['north', 'punjab', 'gujarat', 'maharashtra', 'bengal', 'assam', 'tamil', 'kerala', 'andhra', 'karnataka'];
const BY_LANGUAGE = { pa: 'punjab', gu: 'gujarat', mr: 'maharashtra', bn: 'bengal', as: 'assam', ta: 'tamil', ml: 'kerala', te: 'andhra', kn: 'karnataka' };

// [first day, last day, name (fest.*), picture, regions or everyone]. Moving
// festivals are for 2027, from printed calendars. Days can differ by one from
// place to place, so no date is ever shown. Without a festival near, the
// family on the roof says hello.
const YEARLY = [
  ['01-01', '01-01', 'newyear', 'fest_newyear'], ['01-26', '01-26', 'republic', 'fest_india'],
  ['08-15', '08-15', 'independence', 'fest_india'], ['12-25', '12-25', 'christmas', 'fest_christmas'],
];
const MOVING = [
  ['2027-01-13', '2027-01-13', 'lohri', 'fest_lohri', ['punjab', 'north']],
  ['2027-01-14', '2027-01-15', 'uttarayan', 'fest_kites', ['gujarat']],
  ['2027-01-14', '2027-01-16', 'pongal', 'fest_pongal', ['tamil']],
  ['2027-01-14', '2027-01-15', 'poush', 'fest_kites', ['bengal']],
  ['2027-01-14', '2027-01-15', 'maghbihu', 'fest_lohri', ['assam']],
  ['2027-01-14', '2027-01-15', 'sankranti', 'fest_kites', ['north', 'maharashtra', 'andhra', 'karnataka', 'kerala']],
  ['2027-03-10', '2027-03-11', 'eid', 'fest_eid'],
  ['2027-03-22', '2027-03-23', 'holi', 'fest_holi'],
  ['2027-04-07', '2027-04-07', 'gudipadwa', 'fest_spring', ['maharashtra']],
  ['2027-04-07', '2027-04-07', 'ugadi', 'fest_spring', ['andhra', 'karnataka']],
  ['2027-04-14', '2027-04-14', 'baisakhi', 'fest_spring', ['punjab', 'north']],
  ['2027-04-14', '2027-04-14', 'puthandu', 'fest_spring', ['tamil']],
  ['2027-04-14', '2027-04-15', 'bihu', 'fest_spring', ['assam']],
  ['2027-04-15', '2027-04-15', 'vishu', 'fest_spring', ['kerala']],
  ['2027-04-15', '2027-04-15', 'boishakh', 'fest_spring', ['bengal']],
  ['2027-08-17', '2027-08-17', 'rakhi', 'fest_rakhi'],
  ['2027-09-04', '2027-09-05', 'ganesh', 'fest_ganesh'],
  ['2027-09-12', '2027-09-13', 'onam', 'fest_onam', ['kerala']],
  ['2027-10-05', '2027-10-09', 'durgapuja', 'fest_puja', ['bengal', 'assam']],
  ['2027-10-09', '2027-10-09', 'dussehra', 'fest_puja', ['north', 'punjab', 'gujarat', 'maharashtra', 'tamil', 'kerala', 'andhra', 'karnataka']],
  ['2027-10-28', '2027-10-29', 'diwali', 'fest_diwali'],
];
const SOON = 21; // days
const dayOf = (d) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5;
const dayFrom = (s) => Date.parse(`${s}T00:00:00Z`) / 864e5;

export const regionOf = (settings, lang) => (REGIONS.includes(settings.region) ? settings.region : BY_LANGUAGE[lang] || 'north');

// The festival of today, or the next one within three weeks.
export function nextFestival(date, region) {
  const now = dayOf(date);
  const y = date.getFullYear();
  const all = [...MOVING, ...[y, y + 1].flatMap((n) => YEARLY.map(([a, b, ...rest]) => [`${n}-${a}`, `${n}-${b}`, ...rest]))];
  const near = all.filter(([, last, , , where]) => dayFrom(last) >= now && (!where || where.includes(region)))
    .sort((a, b) => dayFrom(a[0]) - dayFrom(b[0]))[0];
  if (!near || dayFrom(near[0]) - now > SOON) return null;
  return { id: near[2], art: near[3], today: dayFrom(near[0]) <= now };
}
export const festivalNow = () => nextFestival(new Date(), regionOf(store.getSettings(), getLang()));
export const greeting = (f) => t(f.today ? 'fest.today' : 'fest.soon', { name: t(`fest.${f.id}`) });

// Two seconds while the app opens, once per visit. A tap or a key ends it. It
// makes no sound, and a screen reader goes straight to the app.
const SHOWN = 'nani-kahani-splash';
export function splash(ms = 2000) {
  let seen = false;
  try { seen = Boolean(sessionStorage.getItem(SHOWN)); sessionStorage.setItem(SHOWN, '1'); } catch { /* private mode */ }
  if (seen || store.getSettings().splash === false) return Promise.resolve();
  const f = festivalNow();
  const pic = lively(el('div', { class: 'splash-pic' }, picture(f?.art || 'moonlit_roof')), ms + 500);
  const node = el('div', { class: `splash${f ? ` splash-${f.art}` : ''}`, 'aria-hidden': 'true' },
    el('div', { class: 'splash-bits' }, Array.from({ length: 14 }, (_, i) => el('span', { class: `bit bit-${i % 4}`, style: `left:${(i * 37 + 5) % 97}%;animation-delay:${-(i * 0.37) % 2.6}s` }))),
    pic, el('p', { class: 'splash-hello', text: f ? greeting(f) : t('fest.hello') }), el('p', { class: 'splash-name', text: document.querySelector('.brand-name').textContent }));
  document.body.append(node);
  return new Promise((resolve) => {
    const end = () => {
      clearTimeout(timer);
      removeEventListener('keydown', end);
      resolve();
      if (reducedMotion()) return node.remove();
      node.classList.add('gone');
      setTimeout(() => node.remove(), 260);
    };
    const timer = setTimeout(end, ms);
    node.addEventListener('click', end);
    addEventListener('keydown', end);
  });
}
