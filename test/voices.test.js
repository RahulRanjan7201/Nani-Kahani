'use strict';
// Story length, who reads it aloud, and how. All with the pretend Sarvam.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { SPEAKERS, HELLO, MOODS, voiceFor } = require('../voices');
const { VOICE_LANGUAGES, ELDERS } = require('../lesson');
const { createMemoryShares } = require('../db');
const { startApp, passFor, SAMPLE_LESSON } = require('./helpers');

const topic = { topic: 'एक पतंग', storyLang: 'hi-IN', childLang: 'en-IN', elder: 'nani' };

test('voices: 37 names, and a suggestion for every elder in every language', () => {
  assert.equal(SPEAKERS.length, 37);
  assert.equal(new Set(SPEAKERS).size, 37);
  for (const lang of VOICE_LANGUAGES) {
    assert.ok(HELLO[lang], lang);
    for (const elder of ELDERS) {
      const v = voiceFor(elder, lang);
      assert.ok(SPEAKERS.includes(v), `${elder} ${lang}`);
      assert.notEqual(v, 'varun'); // a dramatic voice is only ever picked by a person
    }
  }
  assert.equal(voiceFor('nani', 'ta-IN'), 'ishita');
  assert.equal(voiceFor('nana', 'bn-IN'), 'rehan');
  assert.equal(voiceFor(null, 'hi-IN'), null);
  for (const m of Object.values(MOODS)) assert.ok(m.pace >= 0.5 && m.pace <= 2 && m.temperature >= 0.01 && m.temperature <= 1);
});

test('a long story asks for more pages and is translated whole, in parts that fit', async (t) => {
  const app = await startApp({ shares: createMemoryShares() });
  t.after(app.close);
  const short = await app.api('POST', '/api/write-story', topic);
  assert.equal(short.json.lesson.pages.length, 3);
  assert.match(app.fake.last.chat.messages[0].content, /3 to 5 pages/);
  assert.equal(app.fake.last.chat.max_tokens, 2700);
  assert.equal(app.fake.calls.translate, 1);

  app.fake.state.wordy = 6; // long pages, as a real long story has
  const long = await app.api('POST', '/api/write-story', { ...topic, length: 'long' });
  assert.equal(long.status, 200);
  assert.equal(long.json.lesson.pages.length, 8);
  assert.match(app.fake.last.chat.messages[0].content, /7 or 8 pages/);
  assert.equal(app.fake.last.chat.max_tokens, 4096); // the most Sarvam's free plan allows
  assert.ok(app.fake.calls.translate > 2, 'split into parts');
  assert.ok(app.fake.state.longest <= 2000, `${app.fake.state.longest} characters in one request`);
  assert.equal(long.json.translation.pages.length, 8);
  assert.equal(long.json.passes.pages.length, 8);
  const sent = await app.api('POST', '/api/share', { ...long.json, elder: 'nani', nickname: 'Meera', written: true, speaker: 'kavya' });
  assert.equal(sent.status, 201);
  const opened = await app.api('GET', `/api/share/${sent.json.id}`);
  assert.equal(opened.json.lesson.pages.length, 8);
  assert.equal(opened.json.speaker, 'kavya'); // the child hears the voice that was picked
  for (const speaker of ['nobody', 5, { $ne: 1 }]) assert.equal((await app.api('POST', '/api/share', { ...long.json, elder: 'nani', nickname: 'Meera', written: true, speaker })).status, 400);
  for (const length of ['huge', 5, null]) assert.equal((await app.api('POST', '/api/write-story', { ...topic, length })).status, 400);
});

test('a grandparent who talks for about a minute gets a longer lesson', async (t) => {
  const app = await startApp();
  t.after(app.close);
  const ask = (transcript) => app.api('POST', '/api/lesson', { transcript, storyLang: 'hi-IN', childLang: 'hi-IN', elder: 'nani' });
  await ask('एक पेड़ था। '.repeat(5));
  assert.match(app.fake.last.chat.messages[0].content, /3 to 5 pages/);
  await ask('एक पेड़ था। '.repeat(80));
  assert.match(app.fake.last.chat.messages[0].content, /7 or 8 pages/);
});

test('reading aloud: a picked voice and the feeling of the page', async (t) => {
  const app = await startApp();
  t.after(app.close);
  const text = SAMPLE_LESSON.pages[0].text;
  const say = (more) => app.api('POST', '/api/speak', { text, lang: 'hi-IN', elder: 'nani', pass: passFor(text, 'hi-IN'), ...more });
  await say({});
  assert.deepEqual([app.fake.last.tts.speaker, app.fake.last.tts.pace], ['priya', 0.85]);
  await say({ speaker: 'kabir', mood: 'calm' });
  assert.deepEqual([app.fake.last.tts.speaker, app.fake.last.tts.pace, app.fake.last.tts.temperature], ['kabir', 0.8, 0.5]);
  await say({ speaker: 'kabir', mood: 'lively' });
  assert.equal(app.fake.last.tts.pace, 0.92);
  await say({ speaker: 'kabir', mood: 'calm' });
  assert.equal(app.fake.calls.tts, 3); // the same voice and feeling is not paid for twice
  for (const bad of [{ speaker: 'Kabir' }, { speaker: 'ishita_hi_ads' }, { speaker: null }, { mood: 'angry' }, { mood: 'constructor' }]) assert.equal((await say(bad)).status, 400);
  assert.equal(app.fake.calls.tts, 3);
});

test('trying a voice says only our own greeting, and has its own daily limit', async (t) => {
  const app = await startApp();
  t.after(app.close);
  const hear = (more) => app.api('POST', '/api/try-voice', { lang: 'ta-IN', elder: 'nani', text: 'say this instead', ...more });
  assert.equal((await hear()).status, 200);
  assert.deepEqual([app.fake.last.tts.text, app.fake.last.tts.speaker], [HELLO['ta-IN'], 'ishita']);
  for (const s of SPEAKERS.slice(0, 14)) assert.equal((await hear({ speaker: s })).status, 200, s);
  assert.equal((await hear({ speaker: SPEAKERS[20] })).status, 429);
  assert.equal((await hear({ speaker: SPEAKERS[3] })).status, 200); // heard before: costs nothing
  assert.equal(app.fake.calls.tts, 15);
  assert.equal((await hear({ speaker: 'nobody' })).status, 400);
  assert.equal((await hear({ lang: 'mai-IN' })).status, 400);
});

test('every menu has the new words', () => {
  const dir = path.join(__dirname, '../public/i18n');
  for (const l of JSON.parse(fs.readFileSync(path.join(dir, 'index.json'), 'utf8')).menus) {
    const words = JSON.parse(fs.readFileSync(path.join(dir, `${l}.json`), 'utf8'));
    for (const k of ['length.label', 'length.short', 'length.long', 'speaker.label', 'speaker.auto', 'speaker.hear', 'speaker.hint', 'speaker.female', 'speaker.male', 'speaker.deep']) assert.ok(words[k], `${l} ${k}`);
  }
});
