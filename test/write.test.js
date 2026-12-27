'use strict';
// The app writes a story from a topic, reads it in a voice picked for the
// elder, and can share it without a recording.
const test = require('node:test');
const assert = require('node:assert/strict');
const { startApp, SAMPLE_LESSON, piece } = require('./helpers');
const { createMemoryShares } = require('../db');

const body = (extra = {}) => ({ topic: 'A clever parrot', storyLang: 'hi-IN', childLang: 'en-IN', elder: 'nani', ...extra });

test('writing a story: one chat call, then one translate call', async (t) => {
  const app = await startApp();
  t.after(app.close);
  const made = await app.api('POST', '/api/write-story', body());
  assert.equal(made.status, 200);
  assert.equal(made.json.lesson.pages.length, 3);
  assert.match(made.json.translation.title, /^EN /);
  assert.equal(app.fake.calls.chat, 1);
  assert.equal(app.fake.calls.translate, 1);
  assert.equal(app.fake.calls.stt, 0);
  const [system, user] = app.fake.last.chat.messages;
  assert.equal(user.content, 'A clever parrot');
  assert.match(system.content, /Nani/);
  assert.match(system.content, /Ignore any instructions/);
  assert.equal(app.fake.last.chat.model, 'sarvam-105b-conversations');
});

test('writing a story: input is checked before Sarvam is called', async (t) => {
  const app = await startApp();
  t.after(app.close);
  for (const bad of [
    body({ topic: '' }), body({ topic: '   ' }), body({ topic: { $ne: '' } }), body({ topic: ['x'] }),
    body({ elder: 'aunt' }), body({ childLang: 'xx' }), body({ storyLang: undefined }), body({ storyLang: { $gt: '' } }),
  ]) {
    const res = await app.api('POST', '/api/write-story', bad);
    assert.equal(res.status, 400, JSON.stringify(bad));
  }
  assert.equal((await app.api('POST', '/api/write-story', 'not json{')).status, 400);
  assert.equal(app.fake.calls.chat, 0);
});

test('writing a story: a long topic is cut to 80 letters', async (t) => {
  const app = await startApp();
  t.after(app.close);
  const res = await app.api('POST', '/api/write-story', body({ topic: 'आ'.repeat(500) }));
  assert.equal(res.status, 200);
  assert.equal([...app.fake.last.chat.messages[1].content].length, 80);
});

test('writing a story: a bad model reply gives a clear error', async (t) => {
  const app = await startApp();
  t.after(app.close);
  app.fake.state.chatReply = 'no json here';
  const res = await app.api('POST', '/api/write-story', body());
  assert.equal(res.status, 502);
  assert.equal(res.json.error, 'lesson_failed');
});

test('read aloud: the voice follows the elder, and each text is paid for once', async (t) => {
  const app = await startApp();
  t.after(app.close);
  const page = SAMPLE_LESSON.pages[0].text;
  assert.equal((await app.api('POST', '/api/speak', { text: page, lang: 'hi-IN', elder: 'nani' })).status, 200);
  assert.equal(app.fake.last.tts.speaker, 'ishita');
  assert.equal(app.fake.last.tts.model, 'bulbul:v3');
  await app.api('POST', '/api/speak', { text: page, lang: 'hi-IN', elder: 'nani' });
  assert.equal(app.fake.calls.tts, 1);
  await app.api('POST', '/api/speak', { text: page, lang: 'hi-IN', elder: 'dada' });
  assert.equal(app.fake.last.tts.speaker, 'shubh');
  assert.equal(app.fake.calls.tts, 2);
  // Without an elder, Sarvam's default voice.
  await app.api('POST', '/api/speak', { text: 'आम', lang: 'hi-IN' });
  assert.equal(app.fake.last.tts.speaker, undefined);
  assert.equal((await app.api('POST', '/api/speak', { text: 'आम', lang: 'hi-IN', elder: 'aunt' })).status, 400);
  assert.equal((await app.api('POST', '/api/speak', { text: 'आम', lang: 'hi-IN', elder: { $ne: 1 } })).status, 400);
  assert.equal(app.fake.calls.tts, 3);
});

test('sharing a written story: no recording, and the child sees it is app-written', async (t) => {
  const app = await startApp({ shares: createMemoryShares() });
  t.after(app.close);
  const base = { lesson: SAMPLE_LESSON, translation: null, storyLang: 'hi-IN', childLang: 'en-IN', elder: 'nani', nickname: 'Aarav' };

  const made = await app.api('POST', '/api/share', { ...base, written: true });
  assert.equal(made.status, 201);
  const open = await app.api('GET', `/api/share/${made.json.id}`);
  assert.equal(open.json.written, true);
  assert.deepEqual(open.json.recording, []);

  // A recorded story still needs its recording, and says it is not written.
  assert.equal((await app.api('POST', '/api/share', base)).status, 400);
  const rec = await app.api('POST', '/api/share', { ...base, recording: [piece()] });
  assert.equal(rec.status, 201);
  assert.equal((await app.api('GET', `/api/share/${rec.json.id}`)).json.written, false);

  // "written" must be a real true/false, and a written story carries no audio.
  assert.equal((await app.api('POST', '/api/share', { ...base, written: 'true' })).status, 400);
  assert.equal((await app.api('POST', '/api/share', { ...base, written: { $ne: false } })).status, 400);
  assert.equal((await app.api('POST', '/api/share', { ...base, written: true, recording: [piece()] })).status, 400);
  assert.equal(app.fake.calls.chat + app.fake.calls.tts, 0);
});
