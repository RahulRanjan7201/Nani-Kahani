'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { cleanLesson, cleanTranslation, cleanNickname, PLAY } = require('../lesson');
const { cleanAudio } = require('../audio');
const { parseJson, splitNumbered } = require('../sarvam');
const { SAMPLE_LESSON, webm, piece } = require('./helpers');

const copy = (x) => JSON.parse(JSON.stringify(x));

test('cleanLesson keeps a good lesson', () => {
  const out = cleanLesson(SAMPLE_LESSON);
  assert.equal(out.title, SAMPLE_LESSON.title);
  assert.equal(out.pages.length, 3);
  assert.equal(out.words.length, 5);
  assert.equal(out.questions[2].answer, 2);
});

test('cleanLesson rejects non-strings, including MongoDB operators', () => {
  const l = copy(SAMPLE_LESSON);
  l.title = { $ne: '' };
  assert.equal(cleanLesson(l), null);
  const l2 = copy(SAMPLE_LESSON);
  l2.pages[0].text = 42;
  assert.equal(cleanLesson(l2), null);
  assert.equal(cleanLesson([]), null);
  assert.equal(cleanLesson('x'), null);
});

test('cleanLesson trims long text, drops unknown pictures and checks answers', () => {
  const l = copy(SAMPLE_LESSON);
  l.title = 'क'.repeat(500);
  l.pages[0].picture = 'javascript:alert(1)';
  const out = cleanLesson(l);
  assert.equal([...out.title].length, 80);
  assert.equal(out.pages[0].picture, 'home');
  const bad = copy(SAMPLE_LESSON);
  bad.questions[0].answer = 5;
  assert.equal(cleanLesson(bad), null);
  bad.questions[0].answer = '0';
  assert.equal(cleanLesson(bad), null);
});

test('cleanTranslation must line up with its lesson', () => {
  const lesson = cleanLesson(SAMPLE_LESSON);
  const t = copy(lesson);
  assert.ok(cleanTranslation(t, lesson));
  t.pages.pop();
  assert.equal(cleanTranslation(t, lesson), undefined);
  assert.equal(cleanTranslation(null, lesson), null);
});

test('cleanNickname', () => {
  assert.equal(cleanNickname('  Aarav '), 'Aarav');
  assert.equal(cleanNickname(''), '');
  assert.equal(cleanNickname({ $gt: '' }), null);
});

test('cleanAudio allows only real audio of allowed types', () => {
  assert.equal(cleanAudio([piece()]).pieces.length, 1);
  assert.equal(cleanAudio([{ mime: 'audio/webm', data: Buffer.from('<html>hello world</html>').toString('base64') }]).error, 'bad_audio');
  assert.equal(cleanAudio([{ mime: 'text/html', data: webm().toString('base64') }]).error, 'bad_audio');
  assert.equal(cleanAudio([{ mime: 'audio/webm', data: { $ne: '' } }]).error, 'bad_audio');
  assert.equal(cleanAudio([]).error, 'bad_audio');
  assert.equal(cleanAudio([piece(webm(3 * 1024 * 1024 + 10))]).error, 'audio_too_big');
});

test('splitNumbered survives joined lines and other digits, and refuses gaps', () => {
  assert.deepEqual(splitNumbered('[1] One\n\n[2] Two. [3] Three', 3), ['One', 'Two.', 'Three']);
  assert.deepEqual(splitNumbered('[१] एक [२] दो [९] x', 3), null);
  assert.deepEqual(splitNumbered('[१] एक [२] दो', 2), ['एक', 'दो']);
  assert.equal(splitNumbered('[10] x', 1), null);
  for (const bad of ['[1] One', '[2] Two [1] One', '[1] [2] Two', null]) assert.equal(splitNumbered(bad, 2), null);
});

test('parseJson reads JSON from a code fence', () => {
  assert.deepEqual(parseJson('Here:\n```json\n{"a":1}\n```'), { a: 1 });
  assert.equal(parseJson('no json'), null);
});

test('a word card shows the page with the word, a matching drawing, or nothing', async () => {
  const { wordPicture } = await import('../public/js/word-art.js');
  const { SCENE_NAMES } = await import('../public/js/scenes.js');
  const card = (word, meaning) => wordPicture({ pages: [{ text: 'पेड़ के नीचे आराम किया।', picture: 'river' }, { text: 'Mira saw the Kites.', picture: 'sun' }], words: [{ word, meaning }] }, 0);
  assert.equal(card('पेड़', 'tree'), 'river'); // on that page
  assert.equal(card('आम', 'mango'), 'mango'); // not the "आम" inside "आराम"
  assert.equal(card('kites', ''), 'sun');
  assert.equal(card('নদী', 'the river'), 'river');
  assert.equal(card('शाम', 'evening'), null);
  assert.ok(SCENE_NAMES.includes(card('হাতি', 'elephant')));
});

test('the director can only pick effects from our own lists', () => {
  const out = cleanLesson(SAMPLE_LESSON);
  assert.deepEqual(out.pages[0].play, { move: 'butterfly', air: 'petals', sound: 'bells', camera: 'float' });
  assert.deepEqual(out.pages[1].play, { move: 'parrot', sound: 'drum' });
  assert.equal('play' in out.pages[2], false);
  assert.deepEqual(cleanLesson(out), out);
  for (const play of ['bird', ['bird'], 7, null, { move: 'constructor', air: '__proto__', sound: 'https://x.example/a.mp3', camera: ['left'] }, { move: { $ne: '' } }, JSON.parse('{"__proto__":{"move":"bird"}}')]) {
    const l = copy(SAMPLE_LESSON);
    l.pages[0].play = play;
    assert.equal('play' in cleanLesson(l).pages[0], false, JSON.stringify(play));
  }
  const tr = cleanTranslation(copy(SAMPLE_LESSON), out);
  assert.ok(tr.pages.every((p) => !('play' in p)));
});

test('the phone knows every effect, and every picture gets one that suits it', async () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const read = (f) => fs.readFileSync(path.join(__dirname, '..', 'public', f), 'utf8');
  // No browser here, so the two helpers that need one are replaced.
  const code = read('js/stage.js').replace(/^import .*$/gm, '').replace('const MOVES =', 'export const MOVES =').replace('const AIR =', 'export const AIR =').replace('const HOUSE =', 'export const HOUSE =').replace('const SUITS =', 'export const SUITS =');
  const s = await import(`data:text/javascript,${encodeURIComponent(code)}`);
  const { SCENE_NAMES } = await import(`data:text/javascript,${encodeURIComponent(read('js/scenes.js'))}`);
  assert.deepEqual(s.PLAY, PLAY);
  assert.deepEqual(['none', ...Object.keys(s.MOVES)].sort(), [...PLAY.move].sort());
  assert.deepEqual(['none', ...Object.keys(s.AIR)].sort(), [...PLAY.air].sort());
  for (const name of SCENE_NAMES) assert.ok(s.HOUSE[name], name);
  for (const name of [...SCENE_NAMES, 'sample_title', 'nonsense']) {
    const { move, air } = s.SUITS[(s.HOUSE[name] || s.HOUSE.home)[0]];
    for (const m of [...PLAY.move, 'x']) for (const a of [...PLAY.air, 'constructor']) {
      const d = s.direct(name, { move: m, air: a, sound: 'bells', camera: 'left' });
      assert.ok(move.includes(d.move) && air.includes(d.air), `${name} ${m} ${a}`);
    }
  }
  for (const kind of Object.keys(s.SUITS)) for (const w of s.SURPRISES[kind]) assert.ok(s.WOW[w], w);
  assert.equal(s.direct('moonlit_roof', { move: 'parrot' }).move, 'lantern');
  assert.equal(s.direct('parrot', { move: 'parrot' }).move, 'butterfly');
  const css = read('css/app.css');
  for (const c of PLAY.camera) if (c !== 'still') assert.ok(css.includes(`.cam-${c} .cam`), c);
});
