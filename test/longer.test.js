'use strict';
// The longest stories, stories told in one language and read in another, topics
// and quiz questions read aloud.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { startApp, piece, wav } = require('./helpers');
const { checkTopic } = require('../guardrails');
const { createMemoryShares } = require('../db');
const CONSENT = require('../public/consent.json');

const topic = { topic: 'a kite', elder: 'nani', storyLang: 'hi-IN', childLang: 'en-IN', nickname: '' };
const browser = (f) => import(`data:text/javascript,${encodeURIComponent(fs.readFileSync(path.join(__dirname, '../public/js', f), 'utf8'))}`);

test('the longest story is written in two halves, then checked as one', async (t) => {
  const app = await startApp();
  t.after(app.close);
  const res = await app.api('POST', '/api/write-story', { ...topic, length: 'longest' });
  assert.equal(res.status, 200);
  assert.equal(res.json.lesson.pages.length, 12); // 7 came back each time: the extra ones are cut
  assert.equal(res.json.lesson.questions.length, 3);
  assert.equal(res.json.passes.pages.length, 12);
  assert.deepEqual([app.fake.calls.chat, app.fake.calls.judge], [2, 1]);
  const [system, user] = app.fake.last.chat.messages.map((m) => m.content);
  assert.match(system, /second half/);
  assert.match(user, /First half of the story/);
  assert.equal(JSON.parse(app.fake.last.judge.messages[1].content.match(/\{[\s\S]*\}/)[0]).pages.length, 12);
  assert.equal((await app.api('POST', '/api/write-story', { ...topic, length: 'endless' })).status, 400);
});

test('a longest story can be read in a copied voice and sent', async (t) => {
  const app = await startApp({ shares: createMemoryShares() });
  t.after(app.close);
  const sample = [piece(wav(), 'audio/wav')];
  app.fake.state.transcript = CONSENT['en-IN'].read;
  const { pass: voicePass } = (await app.api('POST', '/api/voice-check', { sample, consent: true, lang: 'en-IN' })).json;
  const s = (await app.api('POST', '/api/write-story', { ...topic, length: 'longest' })).json;
  const copy = await app.api('POST', '/api/voice-copy', { sample, voicePass, lang: 'hi-IN', pages: s.lesson.pages.map((p, i) => ({ text: p.text, pass: s.passes.pages[i] })) });
  assert.deepEqual([copy.status, copy.json.pages.length], [200, 12]);
  const sent = await app.api('POST', '/api/share', { lesson: s.lesson, translation: s.translation, storyLang: 'hi-IN', childLang: 'en-IN', elder: 'nani', nickname: '', seal: s.seal, written: true, copy: copy.json });
  assert.equal(sent.status, 201);
});

test('told in English, read in Hindi: the label is signed and the recording is not needed', async (t) => {
  const app = await startApp({ shares: createMemoryShares() });
  t.after(app.close);
  const told = { transcript: 'There was a mango tree in my village.', elder: 'nani', storyLang: 'hi-IN', childLang: 'en-IN', nickname: '', told: true };
  const made = await app.api('POST', '/api/lesson', told);
  assert.equal(made.status, 200);
  assert.equal(made.json.storyLang, 'hi-IN');
  assert.match(app.fake.last.chat.messages[0].content, /Tell the same story in Hindi/);
  assert.equal((await app.api('POST', '/api/lesson', { ...told, told: 'yes' })).status, 400);
  const s = made.json;
  const body = { lesson: s.lesson, translation: s.translation, storyLang: 'hi-IN', childLang: 'en-IN', elder: 'nani', nickname: '', seal: s.seal, written: true, told: true };
  assert.equal((await app.api('POST', '/api/share', { ...body, told: false })).status, 403); // it cannot pass as the app's own
  assert.equal((await app.api('POST', '/api/share', { ...body, told: 1 })).status, 400);
  const sent = await app.api('POST', '/api/share', body);
  assert.equal(sent.status, 201);
  const open = (await app.api('GET', `/api/share/${sent.json.id}`)).json;
  assert.deepEqual([open.told, open.recording.length], [true, 0]);
  // Their own story is never swapped for a ready-made one.
  app.fake.state.verdict = '{"safe": false}';
  assert.equal((await app.api('POST', '/api/lesson', told)).json.error, 'not_safe');
});

test('quiz questions can be read aloud, with their answers and nothing else', async (t) => {
  const { askAloud } = await browser('topics.js');
  const app = await startApp();
  t.after(app.close);
  const s = (await app.api('POST', '/api/write-story', topic)).json;
  assert.equal(s.passes.questions.length, 3);
  const say = (text, i) => app.api('POST', '/api/speak', { text, lang: 'hi-IN', elder: 'nani', pass: s.passes.questions[i] });
  for (const [i, q] of s.lesson.questions.entries()) assert.equal((await say(askAloud(q), i)).status, 200);
  assert.equal((await say('कुछ और बोलो', 0)).status, 403);
  // Too long to be read in one go: the question alone.
  const long = { q: 'क'.repeat(150), choices: ['ख'.repeat(60), 'ग'.repeat(60), 'घ'.repeat(60)] };
  assert.equal(askAloud(long), long.q);
});

test('every topic has three ideas, in every menu, that the topic check lets through', async () => {
  const { TOPICS, joinInFor } = await browser('topics.js');
  const dir = path.join(__dirname, '../public/i18n');
  const read = (l) => JSON.parse(fs.readFileSync(path.join(dir, `${l}.json`), 'utf8'));
  assert.equal(Object.keys(TOPICS).length, 8);
  for (const l of read('index').menus) {
    const words = read(l);
    for (const [id, ideas] of Object.entries(TOPICS)) {
      assert.ok(words[`topic.${id}`], `${l} ${id}`);
      assert.equal(ideas.length, 3);
      for (const [, key] of ideas) assert.ok(words[key] && [...words[key]].length <= 80 && !checkTopic(words[key]), `${l} ${key}`);
    }
  }
  const pages = ['train', 'train', 'elephant', 'home', 'moon', 'cow', 'moonlit_roof', 'food'].map((picture) => ({ picture }));
  const found = pages.map((_, i) => joinInFor(pages, i));
  assert.deepEqual(found, ['train', null, 'elephant', null, 'moon', null, null, 'yum']);
  for (const l of read('index').menus) for (const what of found.filter(Boolean)) assert.ok(read(l)[`join.${what}`], `${l} ${what}`);
});
