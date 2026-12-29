// Stories (with the recording) stay on this phone, in IndexedDB.
// The owner key of a share is kept here too, and nowhere else.

const DB_NAME = 'nani-kahani';
let dbPromise = null;

function open() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 3);
      req.onupgradeneeded = () => {
        // 'made': stories a child made here, kept apart from the family quilt.
        // 'voice': one sample for each grandparent who agreed, with their consent.
        for (const name of ['stories', 'made', 'voice']) {
          if (!req.result.objectStoreNames.contains(name)) req.result.createObjectStore(name, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => {
        // A newer version in another tab may upgrade: do not hold it up.
        req.result.onversionchange = () => { req.result.close(); dbPromise = null; };
        resolve(req.result);
      };
      req.onerror = () => { dbPromise = null; reject(req.error); };
      req.onblocked = () => { dbPromise = null; reject(new Error('blocked')); };
    });
  }
  return dbPromise;
}

async function tx(mode, fn, name = 'stories') {
  const db = await open();
  return new Promise((resolve, reject) => {
    const t = db.transaction(name, mode);
    const out = fn(t.objectStore(name));
    t.oncomplete = () => resolve(out && 'result' in out ? out.result : undefined);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  });
}

const newestFirst = (list) => (list || []).sort((a, b) => b.createdAt - a.createdAt);
export const allStories = async () => newestFirst(await tx('readonly', (s) => s.getAll()));
export const allMade = async () => newestFirst(await tx('readonly', (s) => s.getAll(), 'made'));
export const putMade = (story) => tx('readwrite', (s) => s.put(story), 'made');
// Older phones have one sample, saved as 'mine'. It is replaced by a newer one
// from the same person.
export const allVoices = async () => newestFirst(await tx('readonly', (s) => s.getAll(), 'voice')).filter((v, i, all) => all.findIndex((x) => x.elder === v.elder) === i);
export async function deleteVoice(elder) {
  const all = await tx('readonly', (s) => s.getAll(), 'voice');
  await tx('readwrite', (s) => { all.filter((v) => v.elder === elder).forEach((v) => s.delete(v.id)); }, 'voice');
}
export async function putVoice(v) {
  await tx('readwrite', (s) => s.put({ ...v, id: v.elder }), 'voice');
  const old = await tx('readonly', (s) => s.get('mine'), 'voice');
  if (old?.elder === v.elder) await tx('readwrite', (s) => s.delete('mine'), 'voice');
}
export const getStory = (id) => tx('readonly', (s) => s.get(id));
export const putStory = (story) => tx('readwrite', (s) => s.put(story));
export const deleteStory = (id) => tx('readwrite', (s) => s.delete(id));

const SETTINGS_KEY = 'nani-kahani-settings';
const DEFAULTS = { elder: 'nani', nickname: '', childLang: 'en-IN', uiLang: null, makeStory: true, tips: true, autoplay: true, music: true, length: 'short', speaker: null, toured: [] };

export function getSettings() {
  try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}') }; } catch { return { ...DEFAULTS }; }
}
export function saveSettings(patch) {
  const next = { ...getSettings(), ...patch };
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(next)); } catch { /* private mode: keep in memory only */ }
  return next;
}

// How far the child is in each story on this phone. `key` never holds a share
// link, only a short number made from it.
const PLACES_KEY = 'nani-kahani-places';
export function getPlaces() {
  try { return JSON.parse(localStorage.getItem(PLACES_KEY) || '{}') || {}; } catch { return {}; }
}
export function savePlace(key, place) {
  const all = { ...getPlaces(), [key]: { ...place, when: Date.now() } };
  const newest = Object.entries(all).sort((a, b) => b[1].when - a[1].when).slice(0, 60);
  try { localStorage.setItem(PLACES_KEY, JSON.stringify(Object.fromEntries(newest))); } catch { /* private mode */ }
}
export function shareKey(id) {
  let h = 2166136261;
  for (const c of String(id)) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  return `s-${h.toString(36)}`;
}
