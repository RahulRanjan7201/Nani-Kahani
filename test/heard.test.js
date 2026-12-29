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

test('answers in the asked order: exact, in a sentence, close spelling, number', async () => {
  const { whichAnswer } = await load('heard.js');
  const toy = [['पतंग', 'A kite'], ['चिड़िया', 'A bird'], ['गुब्बारा', 'A balloon']];
  const fruit = [['आम', 'Mango'], ['केला', 'Banana'], ['सेब', 'Apple']];
  const tree = [['आम', 'Mango'], ['आम का पेड़', 'A mango tree'], ['नदी', 'River']];
  const count = [['तीन', 'Three'], ['एक', 'One'], ['दो', 'Two']];
  const colour = [['लाल पतंग', 'Red kite'], ['नीली पतंग', 'Blue kite'], ['हरी पतंग', 'Green kite']];
  for (const [name, choices, said, want] of [
    ['Hindi', fruit, 'आम', 0], ['Hindi', fruit, 'सेब।', 2], ['English', toy, 'A kite.', 0], ['English', fruit, 'banana', 1],
    ['a short answer that is one', fruit, 'आम', 0],
    ['Hinglish', toy, 'patang', 0], ['Hinglish', toy, 'chidiya', 1], ['Hinglish', toy, 'mujhe lagta hai patang', 0], ['Hinglish', toy, 'काइट', 0], ['Hinglish', toy, 'बलून था', 2], ['Hinglish', fruit, 'मैंगो', 0], ['Hinglish', fruit, 'kela', 1],
    ['sentence', toy, 'मुझे लगता है वो पतंग थी', 0], ['sentence', toy, 'I think it was a balloon', 2], ['sentence', tree, 'वो आम का पेड़ था', 1], ['sentence', colour, 'उसकी नीली पतंग थी', 1],
    ['close spelling', toy, 'चिडीया', 1], ['close spelling', toy, 'baloon', 2],
    ['number', toy, 'दूसरा', 1], ['number', toy, 'दूसरा वाला', 1], ['number', toy, 'number two', 1], ['number', toy, 'Option 3', 2], ['number', toy, 'दो नंबर', 1], ['number', toy, 'pehla wala', 0], ['number', toy, 'the third one', 2], ['number', toy, '2', 1], ['number', toy, '२', 1], ['number', toy, 'দ্বিতীয়', 1],
    ['a number that is an answer', count, 'दो', 2], ['a number that is an answer', count, 'one', 1],
    ['number out of range', toy.slice(0, 2), 'number three', null], ['two numbers', toy, 'पहला या दूसरा', null], ['a number in a sentence', toy, 'एक हाथी था', null],
    ['noise', toy, 'हम', null], ['noise', toy, 'a', null], ['noise', toy, 'uh', null], ['noise', toy, 'हम्म', null], ['noise', toy, 'and the', null], ['noise', tree, 'and', null],
    ['two matches', toy, 'पतंग या चिड़िया', null], ['two matches', toy, 'kite and balloon', null], ['two matches', toy, 'पतंग नहीं चिडिया', null], ['two matches', colour, 'पतंग', null], ['two the same', [['आम'], ['आम'], ['सेब']], 'आम', null],
    ['not that one', toy, 'पतंग नहीं', null], ['not that one', toy, 'not the kite', null],
    ['silence', toy, '', null], ['silence', toy, ' … ', null], ['silence', toy, null, null],
  ]) assert.equal(whichAnswer(choices, said), want, `${name}: ${said}`);
});

test('an iPhone recording (audio/mp4) is accepted for an answer', async (t) => {
  const app = await startApp({});
  t.after(() => app.close());
  const mp4 = Buffer.concat([Buffer.from([0, 0, 0, 28]), Buffer.from('ftypiso5'), Buffer.alloc(200, 1)]).toString('base64');
  for (const mime of ['audio/mp4', 'audio/mp4;codecs=mp4a.40.2', 'audio/mp4; codecs=opus']) {
    assert.equal((await app.api('POST', '/api/transcribe', { purpose: 'answer', lang: 'hi-IN', audio: [{ mime, data: mp4 }] })).status, 200, mime);
    assert.match(app.fake.last.stt, /filename="piece-0\.m4a"/);
  }
});

test('the ear says when it hears somebody', async () => {
  const { createEar } = await load('recorder.js');
  let ms = 0;
  const ear = createEar({ now: () => (ms += 200) });
  ear(0.02); ear(0.5);
  assert.equal(ear.hears(), false); // a knock
  ear(0.5);
  assert.equal(ear.hears(), true);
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
