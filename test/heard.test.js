'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { startApp, webm } = require('./helpers');

const load = (f) => import(`data:text/javascript,${encodeURIComponent(fs.readFileSync(path.join(__dirname, '..', 'public', 'js', f), 'utf8'))}`);

test('a spoken answer is found, also with other spellings and words around it', async () => {
  const { whichAnswer } = await load('heard.js');
  const place = [['घर पर', 'On the house'], ['आम के पेड़ पर', 'In the mango tree'], ['नदी में', 'In the river']];
  const what = [['पतंग', 'A kite'], ['चिड़िया', 'A bird'], ['गुब्बारा', 'A balloon']];
  const who = [['माँ ने', 'Mother'], ['दोस्त ने', 'A friend'], ['भाई ने', 'Her brother']];
  for (const [choices, said, want] of [
    [what, 'पतंग', 0], [what, 'पतंग।', 0], [what, 'पतंगे', 0], [what, 'वो पतंग उड़ाती थी', 0], [what, 'चिडिया', 1], [what, 'गुब्बारे', 2], [what, 'Kite', 0], [what, 'a balloon!', 2], [what, 'चि ड़िया', 1],
    [place, 'पेड पर', 1], [place, 'आम के पेड़ पे', 1], [place, 'आम के पेड़ पर अटक गई', 1], [place, 'नदी', 2], [place, 'मुझे लगता है घर पर', 0], [place, 'mango tree', 1], [place, 'the river', 2],
    [who, 'मां ने', 0], [who, 'भाई', 2], [who, 'दोस्त', 1], [who, 'brother', 2],
    [what, 'दूसरा', 1], [what, 'three', 2],
    // Not sure: no guess.
    [place, 'पर', null], [place, 'in the', null], [who, 'ने', null], [what, 'हाथी', null], [what, '', null], [what, '…', null], [what, 'पतंग या चिड़िया', null], [place, 'I do not know', null],
    [[['वनक्कம்'], ['மரம்'], ['வீடு']], 'மரம்', 1], [[['বাগানে'], ['নদীতে'], ['বাড়িতে']], 'নদীতে', 1], [[['घर'], ['पेड़'], ['नदी']], 'नदी', 2],
  ]) assert.equal(whichAnswer(choices, said), want, said);
});

test('the microphone closes after the answer, not before it', async () => {
  const { createEar } = await load('recorder.js');
  let ms = 1;
  const ear = createEar({ now: () => ms });
  const feed = (level, times) => { let r = false; for (let i = 0; i < times; i++) { ms += 200; r = ear(level) || r; } return r; };
  assert.equal(feed(0.6, 1), false); // a knock
  assert.equal(feed(0.02, 20), false); // thinking
  assert.equal(feed(0.5, 4), false); // speaking
  assert.equal(feed(0.03, 3), false); // a short breath
  assert.equal(feed(0.4, 3), false);
  assert.equal(feed(0.03, 7), true);
});

test('an answer goes to Sarvam with its language and the answers as hints', async (t) => {
  const app = await startApp({});
  t.after(() => app.close());
  const send = (more) => fetch(`${app.base}/api/transcribe`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ audio: [{ mime: 'audio/webm', data: webm(400).toString('base64') }], ...more }) });
  const field = (name) => (app.fake.last.stt.match(new RegExp(`name="${name}"\\r\\n\\r\\n([^\\r]*)\\r\\n`)) || [])[1];
  assert.equal((await send({ purpose: 'answer', lang: 'hi-IN', hints: ['kite', 7, 'x'.repeat(500), 'bird'] })).status, 200);
  assert.equal(field('language_code'), 'hi-IN');
  assert.deepEqual(JSON.parse(field('keyterms')), ['kite', 'x'.repeat(60), 'bird']);
  assert.equal((await send({ purpose: 'answer', lang: 'xx', hints: 'no' })).status, 200);
  assert.equal(field('language_code'), 'unknown');
  assert.equal(field('keyterms'), undefined);
  // A story still finds its own language and takes no hints.
  assert.equal((await send({ lang: 'ta-IN', hints: ['a'] })).status, 200);
  assert.equal(field('language_code'), 'unknown');
  assert.equal(field('keyterms'), undefined);
});

test('spoken answers in the sample have a small limit of their own', async (t) => {
  const { createBudget } = require('../budget');
  const app = await startApp({ budget: createBudget({ limits: { stt: 4, sample: 2, chat: 9, translate: 9, tts: 9, clone: 9 } }) });
  t.after(() => app.close());
  const send = (more) => fetch(`${app.base}/api/transcribe`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ audio: [{ mime: 'audio/webm', data: webm(400).toString('base64') }], ...more }) });
  const answer = { purpose: 'answer', lang: 'hi-IN', hints: ['पतंग'] };
  for (const want of [200, 200, 429, 429]) assert.equal((await send({ ...answer, sample: true })).status, want);
  assert.equal(app.fake.calls.stt, 2);
  // Real stories and real links still have theirs.
  assert.equal((await send({})).status, 200);
  assert.equal((await send(answer)).status, 200);
  assert.equal((await send(answer)).status, 429);
});
