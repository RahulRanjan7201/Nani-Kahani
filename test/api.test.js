'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { startApp, piece, passFor } = require('./helpers');

test('making a lesson: hear the story, then make the lesson', async (t) => {
  const app = await startApp();
  t.after(app.close);

  const heard = await app.api('POST', '/api/transcribe', { audio: [piece(), piece()], purpose: 'story' });
  assert.equal(heard.status, 200);
  assert.match(heard.json.transcript, /नानी/);
  assert.equal(heard.json.language, 'hi-IN');
  assert.equal(app.fake.calls.stt, 2);

  const made = await app.api('POST', '/api/lesson', { transcript: heard.json.transcript, storyLang: 'hi-IN', childLang: 'en-IN', elder: 'nani' });
  assert.equal(made.status, 200);
  assert.equal(made.json.lesson.pages.length, 3);
  assert.match(made.json.translation.title, /^EN /);
  assert.equal(made.json.translation.questions[1].answer, 1);
  assert.equal(app.fake.calls.chat, 1);
});

test('no translation call when story and child language match', async (t) => {
  const app = await startApp();
  t.after(app.close);
  const made = await app.api('POST', '/api/lesson', { transcript: 'एक कहानी', storyLang: 'hi-IN', childLang: 'hi-IN', elder: 'dadi' });
  assert.equal(made.status, 200);
  assert.equal(made.json.translation, null);
  assert.equal(app.fake.calls.translate, 0);
});

test('a recorded story is never swapped: two bad replies give a clear error', async (t) => {
  const app = await startApp();
  t.after(app.close);
  app.fake.state.chatReply = 'Sorry, I cannot.';
  const made = await app.api('POST', '/api/lesson', { transcript: 'एक कहानी', childLang: 'en-IN', elder: 'nani' });
  assert.equal(made.status, 422);
  assert.equal(made.json.error, 'not_safe');
  assert.equal(app.fake.calls.chat, 2);
});

test('silence gives no_speech', async (t) => {
  const app = await startApp();
  t.after(app.close);
  app.fake.state.transcript = '';
  const heard = await app.api('POST', '/api/transcribe', { audio: [piece()] });
  assert.equal(heard.status, 422);
  assert.equal(heard.json.error, 'no_speech');
});

test('input is checked', async (t) => {
  const app = await startApp();
  t.after(app.close);
  assert.equal((await app.api('POST', '/api/lesson', { transcript: { $ne: '' }, childLang: 'en-IN', elder: 'nani' })).status, 400);
  assert.equal((await app.api('POST', '/api/lesson', { transcript: 'x', childLang: 'xx', elder: 'nani' })).status, 400);
  assert.equal((await app.api('POST', '/api/lesson', 'not json{')).status, 400);
  assert.equal((await app.api('POST', '/api/transcribe', { audio: [{ mime: 'audio/webm', data: 'aGVsbG8gd29ybGQgaGVsbG8=' }] })).status, 400);
  assert.equal(app.fake.calls.stt + app.fake.calls.chat, 0);
});

test('speak caches the same word', async (t) => {
  const app = await startApp();
  t.after(app.close);
  const a = await app.api('POST', '/api/speak', { text: 'आम', lang: 'hi-IN', pass: passFor('आम', 'hi-IN') });
  const b = await app.api('POST', '/api/speak', { text: 'आम', lang: 'hi-IN', pass: passFor('आम', 'hi-IN') });
  assert.equal(a.status, 200);
  assert.equal(a.json.audio, b.json.audio);
  assert.equal(app.fake.calls.tts, 1);
});

test('pages get safety headers; unknown files are 404', async (t) => {
  const app = await startApp();
  t.after(app.close);
  const home = await app.api('GET', '/');
  assert.equal(home.status, 200);
  assert.match(home.headers.get('content-security-policy'), /script-src 'self'/);
  assert.equal(home.headers.get('referrer-policy'), 'no-referrer');
  assert.equal((await app.api('GET', '/../server.js')).status, 404);
  assert.equal((await app.api('GET', '/%2e%2e/.env')).status, 404);
  assert.deepEqual((await app.api('GET', '/api/config')).json, { sharing: false, making: true, copying: true, version: require('../package.json').version, sampleVoice: fs.existsSync(path.join(__dirname, '../public/audio/sample-nani.mp3')) });
});

test('the sample story page opens', async (t) => {
  const app = await startApp();
  t.after(app.close);
  const res = await app.api('GET', '/sample');
  assert.equal(res.status, 200);
  assert.match(res.text, /<main id="main"/);
});

test('files that did not change are not sent again, and Hindi phones get Hindi early', async (t) => {
  const app = await startApp();
  t.after(app.close);
  const first = await fetch(app.base + '/js/app.js');
  const etag = first.headers.get('etag');
  await first.text();
  const again = await fetch(app.base + '/js/app.js', { headers: { 'if-none-match': etag } });
  assert.equal(again.status, 304);
  assert.equal(await again.text(), '');
  assert.equal((await fetch(app.base + '/js/app.js', { headers: { 'if-none-match': 'W/"old"' } })).status, 200);
  const page = async (lang) => (await fetch(app.base + '/', { headers: { 'accept-language': lang } })).text();
  assert.match(await page('hi-IN,hi;q=0.9'), /href="\/i18n\/hi\.json"/);
  assert.doesNotMatch(await page('en-IN'), /href="\/i18n\/hi\.json"/);
  // Every script the page asks for early exists.
  for (const [, src] of (await page('en')).matchAll(/modulepreload" href="([^"]+)"/g)) assert.equal((await app.api('GET', src)).status, 200, src);
});
