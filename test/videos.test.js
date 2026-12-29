'use strict';
// The story videos: only our own checked stories, pictures, effects and sounds.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { PLAY, cleanLesson } = require('../lesson');
const { checkOutput } = require('../guardrails');
const { startApp } = require('./helpers');
const PUBLIC = path.join(__dirname, '..', 'public');
const { videos } = JSON.parse(fs.readFileSync(path.join(PUBLIC, 'videos.json'), 'utf8'));

test('every story video passes the same checks as a story made by the app', async () => {
  // All our own drawings, also those only the story maker uses.
  const { SCENE_NAMES } = await import(`data:text/javascript,${encodeURIComponent(fs.readFileSync(path.join(PUBLIC, 'js', 'scenes.js'), 'utf8'))}`);
  assert.ok(videos.length >= 5);
  assert.equal(new Set(videos.map((v) => v.id)).size, videos.length);
  for (const v of videos) {
    assert.deepEqual(Object.keys(v).filter((k) => !['id', 'title', 'titleEn', 'cover', 'pages'].includes(k)), []);
    for (const [lang, title, key] of [['hi-IN', v.title, 'hi'], ['en-IN', v.titleEn, 'en']]) {
      const lesson = cleanLesson({ title, pages: v.pages.map((p) => ({ text: p[key], picture: 'home' })), words: [], questions: [{ q: title, choices: [title, title], answer: 0 }] });
      assert.deepEqual(lesson.pages.map((p) => p.text), v.pages.map((p) => p[key]));
      assert.ok(!checkOutput(lesson, lang, lang), `${v.id} ${lang}: ${checkOutput(lesson, lang, lang)}`);
    }
    for (const p of v.pages) {
      assert.deepEqual(Object.keys(p).filter((k) => !['hi', 'en', 'picture', 'play', 'audio'].includes(k)), []);
      assert.ok(SCENE_NAMES.includes(p.picture) || /^sample_/.test(p.picture), p.picture);
      if (p.play) for (const [k, name] of Object.entries(p.play)) assert.ok(PLAY[k].includes(name), `${v.id} ${k} ${name}`);
      // The label says "computer voice", so every page must have one.
      assert.ok(/^\/audio\/[a-z0-9-]+\.mp3$/.test(p.audio) && fs.existsSync(path.join(PUBLIC, p.audio)), p.audio);
    }
  }
});

test('the video page opens by its own link and loads nothing from outside', async (t) => {
  const app = await startApp({});
  t.after(() => app.close());
  const res = await fetch(`${app.base}/videos`);
  assert.equal(res.status, 200);
  const csp = res.headers.get('content-security-policy');
  assert.match(csp, /default-src 'self'/);
  assert.doesNotMatch(csp, /https?:|youtube/);
  assert.doesNotMatch(fs.readFileSync(path.join(PUBLIC, 'js', 'videos.js'), 'utf8'), /https?:\/\/|iframe|innerHTML/);
});

test('the story shelf: our own titles are read aloud, and nothing else without a pass', async () => {
  const app = await startApp();
  try {
    const say = (text, lang = 'hi-IN', url = '/api/speak') => fetch(app.base + url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text, lang }) }).then((r) => r.status);
    const [, own] = videos;
    assert.equal(await say(own.title), 200);
    assert.equal(await say(own.title), 200);
    assert.equal(app.fake.calls.tts, 1); // paid once
    assert.equal(await say(require('../public/sample.json').lesson.title), 200);
    assert.equal(await say('कुछ और'), 403);
    assert.equal(await say(own.title, 'ta-IN'), 403);
    assert.equal(await say(own.pages[0].hi, 'hi-IN', '/api/letters'), 200);
    assert.equal((await fetch(app.base + '/stories')).status, 200);
  } finally { await app.close(); }
});
