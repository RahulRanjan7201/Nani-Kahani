'use strict';
// Shared rules for what a lesson may contain. Everything that reaches the
// browser or the database goes through cleanLesson first.

const PICTURES = ['home', 'tree', 'river', 'sun', 'moon', 'cow', 'bird', 'kite', 'food', 'diya', 'mango', 'rain',
  'elephant', 'parrot', 'girl', 'boy', 'grandmother', 'cloud', 'village', 'train', 'mango_garden', 'fair', 'moonlit_roof'];
// How a page may come alive. The model only picks names from these lists; the
// app draws and plays each one itself (public/js/stage.js has the same lists).
const PLAY = {
  move: ['none', 'bird', 'parrot', 'butterfly', 'kite', 'balloon', 'lantern', 'fish'],
  air: ['none', 'stars', 'fireflies', 'rain', 'snow', 'leaves', 'petals', 'sparkles', 'sunrays'],
  sound: ['none', 'birds', 'water', 'rain', 'wind', 'bells', 'train', 'drum', 'night'],
  camera: ['still', 'closer', 'left', 'right', 'float'],
};
const LANGUAGES = ['hi-IN', 'en-IN', 'bn-IN', 'gu-IN', 'kn-IN', 'ml-IN', 'mr-IN', 'od-IN', 'pa-IN', 'ta-IN', 'te-IN', 'mai-IN'];
// Sarvam has no Maithili voice, and does not list Maithili for its chat models.
// So a Maithili story is written and checked in Hindi, then translated, and
// read aloud in Hindi. `voice` holds that Hindi text.
const VOICE_LANGUAGES = LANGUAGES.filter((l) => l !== 'mai-IN');
const ELDERS = ['nani', 'dadi', 'nana', 'dada'];

const LIMITS = { title: 80, pages: 12, pageText: 300, words: 5, word: 30, meaning: 80, questions: 3, question: 150, choice: 60, ask: 140, idea: 80 };

// Accept only real strings. Numbers, objects and arrays (including MongoDB
// operators like {"$ne": ""}) are rejected, not converted.
function cleanText(value, max) {
  if (typeof value !== 'string') return null;
  const text = value
    // Control characters, and marks that flip or hide text. The joiners
    // U+200C and U+200D stay: Indian scripts need them.
    .replace(/[\u0000-\u0008\u000B-\u001F\u007F-\u009F\u00AD\u200B\u200E\u200F\u202A-\u202E\u2060-\u2069\uFEFF]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!text) return null;
  return [...text].slice(0, max).join('').trimEnd();
}

function isPlainObject(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

// Only known names pass. A wrong or missing one is left out, never an error:
// the app then uses the effect that goes with the picture.
function cleanPlay(input) {
  if (!isPlainObject(input)) return null;
  const play = {};
  for (const [kind, names] of Object.entries(PLAY)) {
    if (Object.hasOwn(input, kind) && typeof input[kind] === 'string' && names.includes(input[kind])) play[kind] = input[kind];
  }
  return Object.keys(play).length ? play : null;
}

function cleanLesson(input) {
  if (!isPlainObject(input)) return null;
  const title = cleanText(input.title, LIMITS.title);
  if (!title) return null;

  if (!Array.isArray(input.pages) || input.pages.length === 0) return null;
  const pages = [];
  for (const p of input.pages.slice(0, LIMITS.pages)) {
    if (!isPlainObject(p)) return null;
    const text = cleanText(p.text, LIMITS.pageText);
    if (!text) return null;
    const picture = typeof p.picture === 'string' && PICTURES.includes(p.picture) ? p.picture : 'home';
    const play = cleanPlay(p.play);
    pages.push({ text, picture, ...(play ? { play } : {}) });
  }

  const words = [];
  if (input.words !== undefined) {
    if (!Array.isArray(input.words)) return null;
    for (const w of input.words.slice(0, LIMITS.words)) {
      if (!isPlainObject(w)) return null;
      const word = cleanText(w.word, LIMITS.word);
      if (!word) return null;
      const meaning = w.meaning === undefined || w.meaning === '' ? '' : cleanText(w.meaning, LIMITS.meaning);
      if (meaning === null) return null;
      words.push({ word, meaning });
    }
  }

  if (!Array.isArray(input.questions) || input.questions.length === 0) return null;
  const questions = [];
  for (const q of input.questions.slice(0, LIMITS.questions)) {
    if (!isPlainObject(q)) return null;
    const text = cleanText(q.q, LIMITS.question);
    if (!text || !Array.isArray(q.choices)) return null;
    const choices = [];
    for (const c of q.choices.slice(0, 3)) {
      const choice = cleanText(c, LIMITS.choice);
      if (!choice) return null;
      choices.push(choice);
    }
    if (choices.length < 2) return null;
    if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer >= choices.length) return null;
    questions.push({ q: text, choices, answer: q.answer });
  }

  // Optional: a question to ask on a call, and an idea for the next story.
  const extras = {};
  for (const key of ['ask', 'idea']) {
    if (input[key] === undefined || input[key] === null || input[key] === '') continue;
    const text = cleanText(input[key], LIMITS[key]);
    if (!text) return null;
    extras[key] = text;
  }

  return { title, pages, words, questions, ...extras };
}

// A translation must line up with the lesson it belongs to: same number of
// pages, words and questions, and the same right answers.
function cleanTranslation(input, lesson) {
  if (input === null || input === undefined) return null;
  const t = cleanLesson(input);
  if (!t || !lesson) return undefined;
  if (t.pages.length !== lesson.pages.length || t.questions.length !== lesson.questions.length || t.words.length !== lesson.words.length) return undefined;
  for (let i = 0; i < t.questions.length; i++) {
    if (t.questions[i].answer !== lesson.questions[i].answer || t.questions[i].choices.length !== lesson.questions[i].choices.length) return undefined;
  }
  // The idea is for the grandparent, so it is not translated.
  delete t.idea;
  if (Boolean(t.ask) !== Boolean(lesson.ask)) return undefined;
  t.pages.forEach((p, i) => { p.picture = lesson.pages[i].picture; delete p.play; });
  return t;
}

// The Hindi words behind a Maithili story: one for each text that can be heard.
// Returns null if there are none, undefined if they do not fit the lesson.
function cleanVoice(input, lesson) {
  if (input === null || input === undefined) return null;
  if (!isPlainObject(input) || !Array.isArray(input.pages) || !Array.isArray(input.words)) return undefined;
  if (input.pages.length !== lesson.pages.length || input.words.length !== lesson.words.length) return undefined;
  const pages = input.pages.map((x) => cleanText(x, LIMITS.pageText));
  const words = input.words.map((x) => cleanText(x, LIMITS.word));
  const ask = lesson.ask ? cleanText(input.ask, LIMITS.ask) : null;
  if (pages.includes(null) || words.includes(null) || (lesson.ask && !ask)) return undefined;
  return { pages, words, ask };
}

function cleanNickname(value) {
  if (value === undefined || value === '') return '';
  const name = cleanText(value, 24);
  if (name === null) return null;
  return name;
}

module.exports = { PICTURES, PLAY, LANGUAGES, VOICE_LANGUAGES, cleanVoice, ELDERS, LIMITS, cleanText, cleanLesson, cleanTranslation, cleanNickname, isPlainObject };
