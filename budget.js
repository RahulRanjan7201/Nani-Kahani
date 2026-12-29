'use strict';
// Whole-site daily limits for Sarvam calls, so one busy day cannot use up all
// the credits. Counts only: no story text, names or visitor details.
// With MongoDB the counts survive restarts; without it they live in memory.

// `sample` is the part of `stt` that spoken answers in the public sample may
// use. Set it lower than `stt` to keep some back for real recordings.
const DEFAULTS = { stt: 500, sample: 500, chat: 500, translate: 500, tts: 500, clone: 500, letters: 500, detect: 500, photo: 500 };
const ENV_NAMES = { stt: 'DAILY_STT_CALLS', sample: 'DAILY_SAMPLE_ANSWERS', chat: 'DAILY_CHAT_CALLS', translate: 'DAILY_TRANSLATE_CALLS', tts: 'DAILY_TTS_CALLS', clone: 'DAILY_CLONE_CALLS', letters: 'DAILY_LETTERS_CALLS', detect: 'DAILY_DETECT_CALLS', photo: 'DAILY_LETTER_PHOTOS' };
const IST_MS = 5.5 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const RETRY_STORE_MS = 60 * 1000;

function limitsFromEnv(env = {}) {
  const limits = {};
  for (const [kind, name] of Object.entries(ENV_NAMES)) {
    const raw = String(env[name] ?? '').trim();
    limits[kind] = /^\d{1,7}$/.test(raw) ? Number(raw) : DEFAULTS[kind];
  }
  return limits;
}

// The day changes at midnight in India.
const dayOf = (ms) => new Date(ms + IST_MS).toISOString().slice(0, 10);

function createBudget({ limits = DEFAULTS, store = null, now = () => Date.now() } = {}) {
  let day = '';
  let used = {};
  let storeDownUntil = 0;

  // True if `n` more calls of this kind fit into today's limit.
  async function take(kind, n = 1) {
    const max = limits[kind];
    const t = now();
    if (dayOf(t) !== day) { day = dayOf(t); used = {}; }
    const counts = used;
    if ((counts[kind] || 0) + n > max) return false;
    counts[kind] = (counts[kind] || 0) + n;
    if (store && t >= storeDownUntil) {
      const id = `${day}|${kind}`;
      const expiresAt = new Date(t + 2 * DAY_MS);
      try {
        const total = await store.countUp(id, n, expiresAt);
        if (total > max) {
          counts[kind] -= n;
          await store.countUp(id, -n, expiresAt).catch(() => {});
          return false;
        }
      } catch {
        // Database down: keep counting in memory, and try it again in a minute.
        storeDownUntil = t + RETRY_STORE_MS;
      }
    }
    return true;
  }

  return { take };
}

module.exports = { createBudget, limitsFromEnv, DEFAULTS, ENV_NAMES };
