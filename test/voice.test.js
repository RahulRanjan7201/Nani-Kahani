'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { startApp, piece, wav } = require('./helpers');
const { heardConsent } = require('../guardrails');
const { createMemoryShares } = require('../db');
const { createBudget } = require('../budget');
const SENTENCE = { en: require('../public/i18n/en.json')['copy.sentence'], hi: require('../public/i18n/hi.json')['copy.sentence'] };
const sample = (ms = 500) => [piece(wav(ms), 'audio/wav')];

test('consent counts only if the sentence was really read', () => {
  const all = [SENTENCE.en, SENTENCE.hi];
  assert.ok(heardConsent(SENTENCE.en, all));
  assert.ok(heardConsent(SENTENCE.hi, all));
  assert.ok(heardConsent('मैं सहमत हूं कि ये ऐप मेरी आवाज की नकल में कहानियां सुनाए इसे कभी भी हटाया जा सकता है', all));
  assert.ok(!heardConsent('Happy birthday beta, how are you? Come home soon.', all));
  assert.ok(!heardConsent('I agree', all));
  assert.ok(!heardConsent(SENTENCE.en.replace('I agree', 'I do not agree'), all));
  assert.ok(!heardConsent('', all));
});

async function agreed(app, s = sample()) {
  app.fake.state.transcript = SENTENCE.hi;
  const res = await app.api('POST', '/api/voice-check', { sample: s, consent: true });
  assert.equal(res.status, 200);
  return res.json.pass;
}
const story = async (app) => (await app.api('POST', '/api/write-story', { topic: 'a kite', elder: 'nani', storyLang: 'hi-IN', childLang: 'en-IN', nickname: '' })).json;
const pagesOf = (s) => s.lesson.pages.map((p, i) => ({ text: p.text, pass: s.passes.pages[i] }));

test('a sample without the consent sentence is refused', async (t) => {
  const app = await startApp();
  t.after(app.close);
  const check = (body) => app.api('POST', '/api/voice-check', body);
  assert.deepEqual([(await check({ sample: sample(), consent: true })).status, app.fake.calls.stt], [422, 1]);
  assert.equal((await check({ sample: sample() })).status, 400);
  assert.equal((await check({ sample: [piece()], consent: true })).status, 400);
  assert.equal((await check({ sample: [...sample(), ...sample()], consent: true })).status, 400);
  assert.equal((await check({ sample: sample(60000), consent: true })).status, 413);
  assert.equal(app.fake.calls.stt, 1);
});

test('a voice copy needs an agreed sample and approved pages', async (t) => {
  const app = await startApp();
  t.after(app.close);
  const voicePass = await agreed(app);
  const s = await story(app);
  const copy = (over) => app.api('POST', '/api/voice-copy', { sample: sample(), voicePass, lang: 'hi-IN', pages: pagesOf(s), ...over });
  assert.equal((await copy({ sample: sample(600) })).json.error, 'no_consent'); // another voice
  assert.equal((await copy({ voicePass: 'x' })).status, 403);
  assert.equal((await copy({ pages: [{ text: 'Say anything I like', pass: s.passes.pages[0] }] })).json.error, 'not_approved');
  assert.equal((await copy({ pages: [] })).status, 400);
  assert.equal(app.fake.calls.clone, 0);
  const ok = await copy();
  assert.equal(ok.status, 200);
  assert.equal(ok.json.pages.length, s.lesson.pages.length);
  assert.equal(ok.json.pages[0].mime, 'audio/mpeg');
  assert.equal(app.fake.calls.clone, s.lesson.pages.length);
  for (const part of ['name="ref_audio"', 'name="text"', 'name="language_code"', 'hi-IN', 'name="output_audio_codec"']) assert.ok(app.fake.last.clone.includes(part), part);
  assert.ok(!app.fake.last.clone.includes('voice_id'));
});

test('only sound made for this story can be shared as a voice copy', async (t) => {
  const shares = createMemoryShares();
  const app = await startApp({ shares });
  t.after(app.close);
  const voicePass = await agreed(app);
  const s = await story(app);
  const copy = (await app.api('POST', '/api/voice-copy', { sample: sample(), voicePass, lang: 'hi-IN', pages: pagesOf(s) })).json;
  const share = (over) => app.api('POST', '/api/share', { lesson: s.lesson, translation: s.translation, storyLang: 'hi-IN', childLang: 'en-IN', elder: 'nani', nickname: '', seal: s.seal, written: true, copy, ...over });
  assert.equal((await share({ copy: { ...copy, pages: [piece(wav(), 'audio/wav')] } })).status, 403);
  assert.equal((await share({ copy: { ...copy, seal: 'x' } })).status, 403);
  assert.equal((await share({ copy: 'x' })).status, 400);
  const sent = await share();
  assert.equal(sent.status, 201);
  const open = (await app.api('GET', `/api/share/${sent.json.id}`)).json;
  assert.deepEqual(open.copy, copy.pages);
  assert.deepEqual(open.recording, []);
  assert.ok(!JSON.stringify(shares.docs.get(sent.json.id)).includes('RIFF'), 'the sample is never stored');
});

test('voice copies have their own daily limits', async (t) => {
  const app = await startApp({ budget: createBudget({ limits: { stt: 9, chat: 9, translate: 9, tts: 9, clone: 4 } }) });
  t.after(app.close);
  const voicePass = await agreed(app);
  const s = await story(app);
  const copy = () => app.api('POST', '/api/voice-copy', { sample: sample(), voicePass, lang: 'hi-IN', pages: pagesOf(s) });
  assert.equal((await copy()).status, 200); // 3 pages of 4
  assert.equal((await copy()).json.error, 'daily_limit');
  assert.equal(app.fake.calls.clone, 3);
});
