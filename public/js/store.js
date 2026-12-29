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
        // 'voice': the one sample of the grandparent's voice, with their consent.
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
export const getVoice = () => tx('readonly', (s) => s.get('mine'), 'voice');
export const putVoice = (v) => tx('readwrite', (s) => s.put({ ...v, id: 'mine' }), 'voice');
export const deleteVoice = () => tx('readwrite', (s) => s.delete('mine'), 'voice');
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
