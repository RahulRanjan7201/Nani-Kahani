// Stories (with the recording) stay on this phone, in IndexedDB.
// The owner key of a share is kept here too, and nowhere else.

const DB_NAME = 'nani-kahani';
let dbPromise = null;

function open() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore('stories', { keyPath: 'id' });
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => { dbPromise = null; reject(req.error); };
      req.onblocked = () => { dbPromise = null; reject(new Error('blocked')); };
    });
  }
  return dbPromise;
}

async function tx(mode, fn) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const t = db.transaction('stories', mode);
    const out = fn(t.objectStore('stories'));
    t.oncomplete = () => resolve(out && 'result' in out ? out.result : undefined);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  });
}

export async function allStories() {
  const list = await tx('readonly', (s) => s.getAll());
  return (list || []).sort((a, b) => b.createdAt - a.createdAt);
}
export const getStory = (id) => tx('readonly', (s) => s.get(id));
export const putStory = (story) => tx('readwrite', (s) => s.put(story));
export const deleteStory = (id) => tx('readwrite', (s) => s.delete(id));

const SETTINGS_KEY = 'nani-kahani-settings';
const DEFAULTS = { elder: 'nani', nickname: '', childLang: 'en-IN', uiLang: null };

export function getSettings() {
  try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}') }; } catch { return { ...DEFAULTS }; }
}
export function saveSettings(patch) {
  const next = { ...getSettings(), ...patch };
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(next)); } catch { /* private mode: keep in memory only */ }
  return next;
}
