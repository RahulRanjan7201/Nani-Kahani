// Reads a story aloud, page by page, with one audio element. Phones let a page
// play sound only after a tap, and iPhones remember that per element, so the
// same element is unlocked by the first tap and used for every page.

export function silence() {
  const n = 800;
  const b = new DataView(new ArrayBuffer(44 + n * 2));
  const text = (at, s) => [...s].forEach((c, i) => b.setUint8(at + i, c.charCodeAt(0)));
  text(0, 'RIFF'); b.setUint32(4, 36 + n * 2, true); text(8, 'WAVEfmt '); b.setUint32(16, 16, true);
  b.setUint16(20, 1, true); b.setUint16(22, 1, true); b.setUint32(24, 8000, true); b.setUint32(28, 16000, true);
  b.setUint16(32, 2, true); b.setUint16(34, 16, true); text(36, 'data'); b.setUint32(40, n * 2, true);
  return new Blob([b.buffer], { type: 'audio/wav' });
}

// `load(i)` gives the sound of page i. `turn(i)` shows page i. `claim()` stops
// any other sound. `changed()` runs when the state changes.
export function createReader({ count, load, turn, claim, changed, failed }) {
  const audio = new Audio();
  const sounds = new Map();
  let url = null;
  let unlocked = false;
  let run = 0; // goes up whenever something newer starts, so late answers are dropped
  let ended = null;
  const state = { status: 'idle', page: -1, whole: false };

  const set = (status, whole = state.whole) => { state.status = status; state.whole = whole; changed(); };
  function source(blob) {
    if (url) URL.revokeObjectURL(url);
    url = URL.createObjectURL(blob);
    audio.src = url;
  }
  audio.onended = () => { const f = ended; ended = null; if (f) f(); };
  audio.onerror = () => { if (state.status === 'playing') { ended = null; set('idle', false); failed({ code: 'failed' }); } };

  function sound(i) {
    if (!sounds.has(i)) {
      const p = load(i);
      p.catch(() => sounds.delete(i)); // a failed page can be tried again
      sounds.set(i, p);
    }
    return sounds.get(i);
  }

  async function start(i, whole) {
    claim();
    const mine = ++run;
    ended = null;
    audio.pause();
    if (!unlocked) { unlocked = true; source(silence()); audio.play().catch(() => {}); }
    state.page = i;
    set('loading', whole);
    try {
      const blob = await sound(i);
      if (mine !== run) return;
      source(blob);
      ended = () => {
        if (mine !== run) return;
        if (!whole || i + 1 >= count) return set('idle', false);
        turn(i + 1);
        start(i + 1, true);
      };
      set('playing');
      await audio.play();
      if (mine === run && whole && i + 1 < count) sound(i + 1).catch(() => {}); // only the next page
    } catch (err) {
      if (mine !== run || err.name === 'AbortError') return;
      ended = null;
      set('idle', false);
      failed(err);
    }
  }

  return {
    state,
    start,
    toggle(i) {
      if (state.page === i && state.status === 'playing') { audio.pause(); return set('paused'); }
      if (state.page === i && state.status === 'paused') { claim(); set('playing'); return audio.play().catch(() => set('idle', false)); }
      if (state.page === i && state.status === 'loading') return this.stop();
      return start(i, false);
    },
    stop() { run++; ended = null; audio.pause(); if (state.status !== 'idle') set('idle', false); },
  };
}
