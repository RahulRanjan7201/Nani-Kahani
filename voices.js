'use strict';
// Who reads a story aloud, and how. The names are Sarvam's 37 Bulbul v3
// voices; `best` in voices.json is Sarvam's own table of the voices that suit
// each language. The browser shows the same file.
const VOICES = require('./public/voices.json');

const SPEAKERS = [...VOICES.female, ...VOICES.male];
const HELLO = VOICES.hello;
const ELDER_SEX = { nani: 'female', dadi: 'female', nana: 'male', dada: 'male' };

// The voice for a grandparent in this language. Dadi and Dada get the second
// suggestion where there is one, so a family can tell the two sides apart.
// Without an elder there is none: Sarvam's default voice reads.
function voiceFor(elder, lang) {
  const list = VOICES.best[lang]?.[ELDER_SEX[elder]];
  if (!list) return null;
  return list[elder === 'dadi' || elder === 'dada' ? list.length - 1 : 0];
}

// How a text is said, set by what it is. All slower than normal speech: Sarvam
// suggests 0.8 to 0.9 for learning. A higher temperature is more expressive,
// but can add odd sounds, so it stays close to Sarvam's 0.6.
const MOODS = {
  plain: { pace: 0.85, temperature: 0.6 },
  calm: { pace: 0.8, temperature: 0.5 },
  lively: { pace: 0.92, temperature: 0.7 },
  word: { pace: 0.75, temperature: 0.4 },
};

module.exports = { SPEAKERS, HELLO, MOODS, voiceFor };
