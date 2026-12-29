'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { startApp, piece, wav } = require('./helpers');
const { heardConsent } = require('../guardrails');
const { createMemoryShares } = require('../db');
const { createBudget } = require('../budget');
const CONSENT = require('../public/consent.json');
const { VOICE_LANGUAGES } = require('../lesson');
const { rightScript } = require('../guardrails');
const SENTENCE = { en: CONSENT['en-IN'].read, hi: CONSENT['hi-IN'].read };
const sample = (ms = 500) => [piece(wav(ms), 'audio/wav')];

test('consent counts only if the sentence was really read', () => {
  const en = CONSENT['en-IN'];
  const hi = CONSENT['hi-IN'];
  assert.ok(heardConsent('मैं सहमत हूं कि ये ऐप मेरी आवाज की नकल में कहानियां सुनाए इसे कभी भी हटाया जा सकता है', hi));
  assert.ok(!heardConsent(SENTENCE.hi.replace('सहमत हूँ', 'सहमत नहीं हूँ'), hi));
  assert.ok(!heardConsent('Happy birthday beta, how are you? Come home soon.', en));
  assert.ok(!heardConsent('I agree', en));
  assert.ok(!heardConsent(SENTENCE.en.replace('I agree', 'I do not agree'), en));
  assert.ok(!heardConsent('', en));
});

test('every language a copy can speak has its own sentence to read', () => {
  assert.deepEqual(Object.keys(CONSENT).sort(), [...VOICE_LANGUAGES].sort());
  const { hello } = require('../public/voices.json');
  for (const lang of VOICE_LANGUAGES) {
    const c = CONSENT[lang];
    assert.ok(hello[lang] && rightScript(c.read, lang), lang);
    assert.ok(heardConsent(c.read, c), lang);
    // Said the other way round, only in part, or something else altogether.
    for (const no of c.no) assert.ok(!heardConsent(`${c.read} ${no}`, c), `${lang} ${no}`);
    assert.ok(!heardConsent(c.read.split(/[.।]/)[1], c), lang);
    assert.ok(!heardConsent(hello[lang], c), lang);
    for (const other of VOICE_LANGUAGES) if (other !== lang) assert.ok(!heardConsent(CONSENT[other].read, c), `${other} for ${lang}`);
  }
  // "I do not agree", in one word.
  assert.ok(!heardConsent(CONSENT['kn-IN'].read.replace('ಒಪ್ಪುತ್ತೇನೆ', 'ಒಪ್ಪುವುದಿಲ್ಲ'), CONSENT['kn-IN']));
  assert.ok(!heardConsent(CONSENT['ml-IN'].read.replace('സമ്മതിക്കുന്നു', 'സമ്മതിക്കുന്നില്ല'), CONSENT['ml-IN']));
  assert.ok(!heardConsent(CONSENT['ta-IN'].read.replace('சம்மதிக்கிறேன்', 'சம்மதிக்கவில்லை'), CONSENT['ta-IN']));
  assert.ok(!heardConsent(CONSENT['te-IN'].read.replace('ఒప్పుకుంటున్నాను', 'ఒప్పుకోను'), CONSENT['te-IN']));
});

test('a sample can be read in any language, and the copy says hello in any', async (t) => {
  const app = await startApp();
  t.after(app.close);
  app.fake.state.transcript = CONSENT['ta-IN'].read;
  const check = (lang) => app.api('POST', '/api/voice-check', { sample: sample(), consent: true, lang });
  assert.equal((await check('hi-IN')).json.error, 'no_consent');
  for (const lang of [undefined, 'mai-IN', 'ur-IN']) assert.equal((await check(lang)).status, 400);
  const { pass: voicePass } = (await check('ta-IN')).json;
  assert.match(app.fake.last.stt, /name="language_code"\r\n\r\nta-IN/);
  const hello = (over) => app.api('POST', '/api/try-copy', { sample: sample(), voicePass, lang: 'bn-IN', text: 'Say anything I like', ...over });
  assert.equal((await hello({ voicePass: 'x' })).status, 403);
  assert.equal((await hello({ sample: sample(600) })).status, 403);
  assert.equal((await hello({ lang: 'mai-IN' })).status, 400);
  assert.equal(app.fake.calls.clone, 0);
  for (const lang of VOICE_LANGUAGES) {
    const out = await hello({ lang });
    assert.deepEqual([out.status, out.json.mime], [200, 'audio/mpeg'], lang);
    assert.ok(app.fake.last.clone.includes(require('../public/voices.json').hello[lang]) && app.fake.last.clone.includes(lang), lang);
    assert.ok(!app.fake.last.clone.includes('anything I like'));
  }
  assert.equal((await hello()).json.error, 'daily_limit');
  assert.equal(app.fake.calls.clone, VOICE_LANGUAGES.length);
});

async function agreed(app, s = sample()) {
  app.fake.state.transcript = SENTENCE.hi;
  const res = await app.api('POST', '/api/voice-check', { sample: s, consent: true, lang: 'hi-IN' });
  assert.equal(res.status, 200);
  return res.json.pass;
}
const story = async (app) => (await app.api('POST', '/api/write-story', { topic: 'a kite', elder: 'nani', storyLang: 'hi-IN', childLang: 'en-IN', nickname: '' })).json;
const pagesOf = (s) => s.lesson.pages.map((p, i) => ({ text: p.text, pass: s.passes.pages[i] }));

test('a sample without the consent sentence is refused', async (t) => {
  const app = await startApp();
  t.after(app.close);
  const check = (body) => app.api('POST', '/api/voice-check', { lang: 'hi-IN', ...body });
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
