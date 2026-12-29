'use strict';
// Whole-site daily limits, "out of credits", and visitor addresses.
const test = require('node:test');
const assert = require('node:assert/strict');
const { startApp, piece, passFor } = require('./helpers');
const { createBudget, limitsFromEnv, DEFAULTS } = require('../budget');
const { createMemoryShares } = require('../db');

const NOON = Date.UTC(2026, 11, 28, 6, 30); // 12:00 in India
const HOUR = 60 * 60 * 1000;
const lesson = { transcript: 'एक कहानी', storyLang: 'hi-IN', childLang: 'hi-IN', elder: 'nani' };

test('limits come from the environment; odd values fall back to the defaults', () => {
  assert.deepEqual(limitsFromEnv({}), DEFAULTS);
  const l = limitsFromEnv({ DAILY_STT_CALLS: '7', DAILY_CHAT_CALLS: '0', DAILY_TTS_CALLS: 'lots', DAILY_TRANSLATE_CALLS: '-4' });
  assert.deepEqual(l, { stt: 7, sample: DEFAULTS.sample, chat: 0, translate: DEFAULTS.translate, tts: DEFAULTS.tts, clone: DEFAULTS.clone, letters: DEFAULTS.letters, detect: DEFAULTS.detect, photo: DEFAULTS.photo });
});

test('the count starts again at midnight in India', async () => {
  let t = NOON;
  const b = createBudget({ limits: { chat: 2 }, now: () => t });
  assert.equal(await b.take('chat'), true);
  assert.equal(await b.take('chat'), true);
  assert.equal(await b.take('chat'), false);
  t = NOON + 11.9 * HOUR;
  assert.equal(await b.take('chat'), false);
  t = NOON + 12 * HOUR;
  assert.equal(await b.take('chat'), true);
});

test('many requests at once cannot pass the limit', async () => {
  const b = createBudget({ limits: { chat: 5 }, store: createMemoryShares(), now: () => NOON });
  const all = await Promise.all(Array.from({ length: 20 }, () => b.take('chat')));
  assert.equal(all.filter(Boolean).length, 5);
});

test('with a database the count survives a restart; a broken database does not stop it', async () => {
  const store = createMemoryShares();
  const make = () => createBudget({ limits: { tts: 3 }, store, now: () => NOON });
  const first = make();
  assert.equal(await first.take('tts', 2), true);
  const second = make();
  assert.equal(await second.take('tts', 2), false); // 4 would be too many
  assert.equal(await second.take('tts', 1), true); // the refused calls were given back
  assert.equal(await second.take('tts', 1), false);
  const alone = createBudget({ limits: { tts: 1 }, store: createMemoryShares({ down: true }), now: () => NOON });
  assert.equal(await alone.take('tts'), true);
  assert.equal(await alone.take('tts'), false);
});

test('at the limit the visitor gets daily_limit and Sarvam is not called', async (t) => {
  const app = await startApp({ budget: createBudget({ limits: { stt: 1, chat: 2, translate: 0, tts: 0 } }) });
  t.after(app.close);
  // A two-piece recording needs two calls: refused before the first one.
  const long = await app.api('POST', '/api/transcribe', { audio: [piece(), piece()] });
  assert.equal(long.status, 429);
  assert.deepEqual(long.json, { error: 'daily_limit' });
  assert.equal(app.fake.calls.stt, 0);
  assert.equal((await app.api('POST', '/api/lesson', lesson)).status, 200);
  assert.equal((await app.api('POST', '/api/lesson', lesson)).json.error, 'daily_limit');
  assert.equal((await app.api('POST', '/api/speak', { text: 'आम', lang: 'hi-IN', pass: passFor('आम', 'hi-IN') })).json.error, 'daily_limit');
  assert.equal(app.fake.calls.chat, 1);
  assert.equal(app.fake.calls.tts, 0);
});

test('no translations left today: the lesson still works in its own language', async (t) => {
  const app = await startApp({ budget: createBudget({ limits: { chat: 5, translate: 0 } }) });
  t.after(app.close);
  const made = await app.api('POST', '/api/lesson', { ...lesson, childLang: 'en-IN' });
  assert.equal(made.status, 200);
  assert.equal(made.json.translation, null);
});

test('Sarvam out of credits, or no key: clear codes', async (t) => {
  const app = await startApp();
  t.after(app.close);
  app.fake.state.status = 402;
  const res = await app.api('POST', '/api/lesson', lesson);
  assert.equal(res.status, 503);
  assert.deepEqual(res.json, { error: 'no_credits' });
  const bare = await startApp({ apiKey: '' });
  t.after(bare.close);
  assert.equal((await bare.api('POST', '/api/lesson', lesson)).json.error, 'no_key');
});

test('recordings are sent to saaras:v4', async (t) => {
  const app = await startApp();
  t.after(app.close);
  await app.api('POST', '/api/transcribe', { audio: [piece()] });
  assert.match(app.fake.last.stt, /name="model"\r\n\r\nsaaras:v4\r\n/);
});

test('behind a proxy, each visitor address has its own limit; junk is ignored', async (t) => {
  const app = await startApp({ trustProxy: true });
  t.after(app.close);
  const from = (ip) => app.api('POST', '/api/lesson', {}, { 'x-forwarded-for': ip });
  for (let i = 0; i < 40; i++) assert.equal((await from('203.0.113.5, 10.0.0.1')).status, 400);
  assert.equal((await from('203.0.113.5')).status, 429);
  assert.equal((await from('203.0.113.6')).status, 400);
  for (let i = 0; i < 40; i++) await from(`junk-${i}`);
  assert.equal((await from('junk-new')).status, 429);
});

test('the sample story ships with its own sounds', async (t) => {
  const app = await startApp({ apiKey: '' });
  t.after(app.close);
  const sample = (await app.api('GET', '/sample.json')).json;
  assert.equal(sample.lesson.words.length, 5);
  for (const w of sample.lesson.words) {
    const res = await app.api('GET', w.audio);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('content-type'), 'audio/wav');
    assert.equal(res.text.slice(0, 4), 'RIFF');
  }
  // The pages and the question are read by the computer voice.
  for (const file of [...sample.lesson.pages.map((p) => p.audio), sample.lesson.askAudio]) {
    const res = await app.api('GET', file);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('content-type'), 'audio/mpeg');
  }
  const pictures = [sample.lesson.cover, ...sample.lesson.pages.map((p) => p.picture)];
  assert.equal(new Set(pictures).size, 5);
});
