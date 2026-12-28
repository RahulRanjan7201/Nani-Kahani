// Every word on screen lives in /i18n/<language>.json. English is always
// loaded too: it fills in for anything missing. index.json lists the menus.

// Each language in its own script. The key is the menu language; `code` is
// what Sarvam calls it.
export const LANGUAGES = {
  hi: 'हिंदी', en: 'English', bn: 'বাংলা', gu: 'ગુજરાતી', kn: 'ಕನ್ನಡ', ml: 'മലയാളം', mr: 'मराठी',
  od: 'ଓଡ଼ିଆ', pa: 'ਪੰਜਾਬੀ', ta: 'தமிழ்', te: 'తెలుగు', mai: 'मैथिली',
};
// Browsers know Odia as "or".
const htmlLang = (l) => (l === 'od' ? 'or' : l);
export const tag = (code) => (code === 'od-IN' ? 'or-IN' : code);
export const LANGUAGE_CODES = Object.keys(LANGUAGES).map((l) => `${l}-IN`);
export const languageName = (code) => LANGUAGES[code.split('-')[0]] || code;
export const ELDERS = ['nani', 'dadi', 'nana', 'dada'];

let en = {};
let words = {};
let lang = 'en';
let index = { menus: ['hi', 'en'], unchecked: [] };
const loaded = new Map();

async function load(name) {
  if (!loaded.has(name)) {
    // Kept as a promise: two askers share one download.
    const file = fetch(`/i18n/${name}.json`).then((res) => { if (!res.ok) throw new Error('no menu'); return res.json(); });
    loaded.set(name, file);
    file.catch(() => loaded.delete(name));
  }
  return loaded.get(name);
}

// Once, before the first screen. `soon` is most likely the menu to show.
export async function loadMenus(soon) {
  if (soon) load(soon).catch(() => {});
  const [e, i] = await Promise.all([load('en').catch(() => ({})), load('index').catch(() => index)]);
  en = e;
  index = i;
}
export const menus = () => index.menus.filter((l) => LANGUAGES[l]);
export const isUnchecked = (l = lang) => index.unchecked.includes(l);

// The phone's own language, if there is a menu for it.
export function guessLang() {
  for (const l of navigator.languages || [navigator.language || '']) {
    const short = l.toLowerCase().split('-')[0].replace(/^or$/, 'od');
    if (menus().includes(short)) return short;
  }
  return 'en';
}

// Keeps the old language if the new one cannot be loaded (no internet).
export async function setLang(l) {
  const want = menus().includes(l) ? l : 'en';
  try { words = await load(want); lang = want; } catch { if (lang === 'en') words = en; }
  document.documentElement.lang = htmlLang(lang);
  return lang === want;
}
export const getLang = () => lang;
export const storyCode = () => `${lang}-IN`;

export function t(key, vars = {}) {
  const s = words[key] ?? en[key] ?? key;
  return s.replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? ''));
}
const known = (elder) => (ELDERS.includes(elder) ? elder : 'nani');
export const elderName = (elder) => t(`elder.${known(elder)}`);
// Some languages use one word for both sides of the family. The Family screen
// tells them apart.
export const elderChoice = (elder) => t(`elder.${known(elder)}.pick`);

export function formatDate(iso) {
  const opts = { day: 'numeric', month: 'long' };
  try { return new Date(iso).toLocaleDateString(`${htmlLang(lang)}-IN`, opts); } catch { return ''; }
}
