'use strict';
// English letters under a story, the language of a typed idea, a photographed
// letter, and the list that teaches the voice our family words.
const test = require('node:test');
const assert = require('node:assert/strict');
const { startApp, startFakeSarvam, passFor, sealFor } = require('./helpers');
const { createMemoryShares } = require('../db');
const sample = require('../public/sample.json');

const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(60, 1)]).toString('base64');
const photo = { mime: 'image/jpeg', data: JPEG };
const text = 'नानी के गाँव में आम का पेड़ था';

test('English letters: only for approved text or the sample, and paid for once', async (t) => {
  const app = await startApp();
  t.after(app.close);
  const ask = (b) => app.api('POST', '/api/letters', b);
  assert.equal((await ask({ text, lang: 'hi-IN' })).status, 403);
  assert.equal((await ask({ text, lang: 'hi-IN', pass: passFor(text, 'ta-IN') })).status, 403);
  for (const lang of ['en-IN', 'mai-IN', 'xx', undefined]) assert.equal((await ask({ text, lang, pass: 'x' })).status, 400);
  assert.equal(app.fake.calls.letters, 0);
  for (let i = 0; i < 2; i++) assert.match((await ask({ text, lang: 'hi-IN', pass: passFor(text, 'hi-IN') })).json.letters, /^naani/);
  assert.equal(app.fake.calls.letters, 1);
  assert.deepEqual(app.fake.last.letters, { input: text, source_language_code: 'hi-IN', target_language_code: 'en-IN' });
  assert.equal((await ask({ text: sample.lesson.pages[0].text, lang: 'hi-IN' })).status, 200);
});

test('English letters: a bad answer from Sarvam is not shown', async (t) => {
  const app = await startApp();
  t.after(app.close);
  for (const bad of ['नानी', 'see www.example.com', '<b>naani</b>', 'a gun']) {
    app.fake.state.letters = bad;
    assert.equal((await app.api('POST', '/api/letters', { text, lang: 'hi-IN', pass: passFor(text, 'hi-IN') })).status, 502, bad);
  }
});

test('the language of a typed idea', async (t) => {
  const app = await startApp();
  t.after(app.close);
  const ask = (b) => app.api('POST', '/api/which-language', b);
  assert.deepEqual((await ask({ text: 'ஒரு கிளி' })).json, { language: 'ta-IN' });
  assert.deepEqual(app.fake.last.detect, { input: 'ஒரு கிளி' });
  for (const odd of [null, 'fr-FR', { a: 1 }]) { app.fake.state.detected = odd; assert.deepEqual((await ask({ text: 'x' })).json, { language: null }); }
  for (const bad of [{}, { text: '' }, { text: { $ne: '' } }, []]) assert.equal((await ask(bad)).status, 400);
});

test('a letter: the photo is read in order, and nothing is made yet', async (t) => {
  const app = await startApp();
  t.after(app.close);
  const res = await app.api('POST', '/api/letter', { photo, lang: 'hi-IN', agree: true });
  assert.equal(res.status, 200);
  assert.equal(res.json.text, 'मेरे गाँव में एक आम का पेड़ था। हम सब उसके नीचे खेलते थे।');
  assert.match(app.fake.last.photo, /name="language"\r\n\r\nhi-IN/);
  assert.match(app.fake.last.photo, /name="content_type"\r\n\r\nmixed/);
  assert.match(app.fake.last.photo, /filename="letter.jpg"/);
  assert.equal(app.fake.calls.chat, 0);
});

test('a letter: bad photos and no agreement never reach Sarvam', async (t) => {
  const app = await startApp();
  t.after(app.close);
  const ask = (b) => app.api('POST', '/api/letter', { photo, lang: 'hi-IN', agree: true, ...b });
  for (const bad of [{ agree: false }, { agree: undefined }, { lang: 'xx' }, { photo: null }, { photo: { mime: 'image/svg+xml', data: JPEG } }, { photo: { mime: 'image/png', data: JPEG } }, { photo: { mime: 'image/jpeg', data: '!!' } }]) {
    assert.equal((await ask(bad)).status, 400, JSON.stringify(bad).slice(0, 80));
  }
  assert.equal((await ask({ photo: { mime: 'image/jpeg', data: JPEG + 'A'.repeat(4.2 * 1024 * 1024) } })).status, 413);
  assert.equal(app.fake.calls.photo, 0);
});

test('a letter: unreadable, or too many in a day', async (t) => {
  const app = await startApp();
  t.after(app.close);
  const ask = () => app.api('POST', '/api/letter', { photo, lang: 'hi-IN', agree: true });
  app.fake.state.photoStatus = 'failed';
  assert.equal((await ask()).json.error, 'letter_unread');
  app.fake.state.photoStatus = 'completed';
  app.fake.state.page = [];
  assert.equal((await ask()).json.error, 'letter_unread');
  app.fake.state.page = ['<table><tr><td>आम</td></tr></table>'];
  assert.equal((await ask()).json.text, 'आम');
  for (let i = 0; i < 5; i++) await ask();
  assert.equal((await ask()).json.error, 'daily_limit');
  assert.equal(app.fake.calls.photo, 8);
});

test('a lesson from a letter: same checks, never swapped, can be shared as a letter', async (t) => {
  const app = await startApp({ shares: createMemoryShares() });
  t.after(app.close);
  const ask = (b = {}) => app.api('POST', '/api/lesson', { transcript: text, storyLang: 'hi-IN', childLang: 'en-IN', elder: 'nani', letter: true, ...b });
  assert.equal((await ask({ letter: 'yes' })).status, 400);
  const made = (await ask()).json;
  assert.equal(made.letter, true);
  assert.equal(made.written, true);
  const send = (b = {}) => app.api('POST', '/api/share', { lesson: made.lesson, translation: made.translation, storyLang: 'hi-IN', childLang: 'en-IN', elder: 'nani', nickname: '', seal: made.seal, written: true, letter: true, ...b });
  assert.equal((await send({ letter: undefined })).status, 403, 'the label cannot be taken off');
  const sent = await send();
  assert.equal(sent.status, 201);
  assert.equal((await app.api('GET', `/api/share/${sent.json.id}`)).json.letter, true);
  app.fake.state.verdict = '{"safe": false}';
  assert.equal((await ask()).json.error, 'not_safe');
});

test('an app story cannot be sent with the letter label', async (t) => {
  const app = await startApp({ shares: createMemoryShares() });
  t.after(app.close);
  const story = { lesson: sample.lesson, translation: null, storyLang: 'hi-IN', childLang: 'hi-IN', written: true, ready: false };
  const res = await app.api('POST', '/api/share', { ...story, elder: 'nani', nickname: '', seal: sealFor(story), letter: true });
  assert.equal(res.status, 403);
});

const say = (app, text, lang) => app.api('POST', '/api/speak', { text, lang, elder: 'nani', pass: passFor(text, lang) });

test('family words: the list is saved once, used again after a restart, and only for English', async (t) => {
  const fake = await startFakeSarvam();
  const one = await startApp({ fake });
  t.after(one.close);
  await say(one, text, 'hi-IN');
  assert.equal(fake.calls.dict, 0);
  assert.equal(fake.last.tts.dict_id, undefined);
  await Promise.all([say(one, 'Nani lit a diya.', 'en-IN'), say(one, 'Dadi smiled.', 'en-IN')]);
  assert.equal(fake.calls.dict, 2); // look, then save
  assert.equal(fake.last.tts.dict_id, 'p_5cb7faa6');
  assert.match(fake.last.dict, /name="file"; filename="nani-kahani.json"\r\nContent-Type: application\/json/);
  const two = await startApp({ fake });
  t.after(two.close);
  await say(two, 'Nani laughed.', 'en-IN');
  assert.equal(fake.calls.dict, 4); // look, read, and no second copy
  assert.equal(Object.keys(fake.state.dicts).length, 1);
});

test('family words: without the list the story is still read aloud', async (t) => {
  const app = await startApp();
  t.after(app.close);
  app.fake.state.dictStatus = 500;
  assert.equal((await say(app, 'Nani lit a diya.', 'en-IN')).status, 200);
  assert.equal(app.fake.last.tts.dict_id, undefined);
  assert.equal((await say(app, 'Nani laughed.', 'en-IN')).status, 200);
  assert.equal(app.fake.calls.dict, 3, 'three tries, then not asked again at once');
});

test('family words: a list deleted at Sarvam does not stop the voice', async (t) => {
  const app = await startApp();
  t.after(app.close);
  await say(app, 'Nani lit a diya.', 'en-IN');
  app.fake.state.dicts = {};
  assert.equal((await say(app, 'Nani laughed.', 'en-IN')).status, 200);
  assert.equal(app.fake.last.tts.dict_id, undefined);
});
