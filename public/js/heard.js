// Which answer did the child say? Speech-to-text rarely gives the exact
// spelling on the screen, so words are compared loosely. If two answers fit
// about as well, or none does, the answer is null: a child is never marked
// wrong for a word the app did not hear well.
//
// The order: the exact answer, an answer inside a sentence, a close spelling
// (also Hindi in English letters, or English in Hindi letters), then "number
// two". Each step counts only if exactly one answer fits.

// Marks that are often written in two ways: nukta, chandrabindu, joiners.
export function plain(text) {
  return String(text || '').normalize('NFD').toLowerCase()
    .replace(/[\u093C\u09BC\u0A3C\u0ABC\u0B3C\u0CBC\u200C\u200D]/g, '')
    .replace(/\u0901/g, '\u0902').replace(/\u0981/g, '\u0982')
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();
}

// 1 for the same word, less for each letter that differs.
export function alike(a, b) {
  const x = [...a];
  const y = [...b];
  if (!x.length || !y.length) return 0;
  let row = y.map((_, j) => j + 1);
  x.forEach((c, i) => {
    let corner = i;
    let left = i + 1;
    row = y.map((d, j) => {
      const best = Math.min(left + 1, row[j] + 1, corner + (c === d ? 0 : 1));
      corner = row[j];
      left = best;
      return best;
    });
  });
  return 1 - row[y.length - 1] / Math.max(x.length, y.length);
}

// "Number two", for people who say the place and not the answer.
const ORDINALS = [
  ['first', 'पहला', 'पहली', 'पहले', 'पहिला', 'पहिली', 'पहिले', 'pehla', 'pehli', 'pahla', 'pahli', 'প্রথম', 'முதல்', 'முதலாவது', 'మొదటి', 'మొదటిది'],
  ['second', 'दूसरा', 'दूसरी', 'दूसरे', 'दुसरा', 'दुसरी', 'दुसरे', 'doosra', 'doosri', 'dusra', 'dusri', 'দ্বিতীয়', 'இரண்டாவது', 'రెండో', 'రెండవ', 'రెండోది'],
  ['third', 'तीसरा', 'तीसरी', 'तीसरे', 'तिसरा', 'तिसरी', 'तिसरे', 'teesra', 'teesri', 'tisra', 'tisri', 'তৃতীয়', 'மூன்றாவது', 'మూడో', 'మూడవ', 'మూడోది'],
].map((l) => l.map(plain));
const NUMBERS = [
  ['1', 'one', 'एक', 'ek', 'এক', 'ஒன்று', 'ఒకటి'], ['2', 'two', 'दो', 'दोन', 'do', 'দুই', 'இரண்டு', 'రెండు'], ['3', 'three', 'तीन', 'teen', 'তিন', 'மூன்று', 'మూడు'],
].map((l) => l.map(plain));
// A plain number can be part of any sentence ("one boy"). It is the number of
// an answer only by itself, or beside one of these.
const NUMBER_WORDS = ['number', 'no', 'option', 'answer', 'नंबर', 'नम्बर', 'ऑप्शन', 'विकल्प', 'क्रमांक', 'पर्याय', 'নম্বর', 'எண்', 'నంబర్', 'nambar'].map(plain);
const NOT = ['not', 'don', 'isn', 'नहीं', 'नही', 'मत', 'nahi', 'nahin', 'नाही', 'না', 'இல்லை', 'కాదు'].map(plain);

const GOOD = 0.66; // a word this alike counts as heard
const SURE = 0.6; // an answer needs this much
const CLEAR = 0.25; // and to be this far ahead of the next

function scores(choices, said) {
  const words = choices.map((c) => plain(c).split(' ').filter(Boolean));
  const heard = said.split(' ').filter(Boolean);
  const best = (w, list) => { const s = Math.max(0, ...list.map((x) => alike(w, x))); return s >= GOOD ? s : 0; };
  // A word that is in several answers ("in the") says little.
  const weight = (w) => [...w].length * (words.filter((list) => best(w, list)).length > 1 ? 0.1 : 1);
  return words.map((list) => {
    const part = (from, to) => {
      const all = from.reduce((n, w) => n + weight(w), 0);
      return all ? from.reduce((n, w) => n + weight(w) * best(w, to), 0) / all : 0;
    };
    // Said all of the answer (with words around it), or a telling part of it,
    // or the same thing with the spaces somewhere else.
    const joined = alike(list.join(''), heard.join(''));
    return Math.max(part(list, heard), part(heard, list), joined >= 0.75 ? joined : 0);
  });
}

// The consonants of a word, the same for both scripts: काइट and kite are "kt",
// पतंग and patang are "ptng". Only for Devanagari and English letters.
const SOUNDS = { क: 'k', ख: 'k', ग: 'g', घ: 'g', ङ: 'n', च: 'c', छ: 'c', ज: 'j', झ: 'j', ञ: 'n', ट: 't', ठ: 't', ड: 'd', ढ: 'd', ण: 'n', त: 't', थ: 't', द: 'd', ध: 'd', न: 'n', प: 'p', फ: 'f', ब: 'b', भ: 'b', म: 'm', य: '', र: 'r', ल: 'l', ळ: 'l', व: 'v', श: 's', ष: 's', स: 's', ह: '', 'ं': 'n' };
function sound(word) {
  if (/^[a-z]+$/.test(word)) {
    return word.replace(/ch/g, 'C').replace(/sh/g, 's').replace(/ph/g, 'f').replace(/([kgtdbjC])h/g, '$1').replace(/ck/g, 'k').replace(/c(?=[eiy])/g, 's').replace(/[cq]/g, 'k').replace(/x/g, 'ks').replace(/w/g, 'v').replace(/z/g, 'j')
      .replace(/[aeiouyh]/g, '').replace(/C/g, 'c').replace(/(.)\1+/g, '$1');
  }
  if (!/^[\u0900-\u097F]+$/.test(word)) return '';
  return [...word].map((c) => SOUNDS[c] || '').join('').replace(/(.)\1+/g, '$1');
}
// Does a word written in the other script sound like a telling word of this answer?
const latin = (w) => /^[a-z]+$/.test(w);
const SMALL = ['and', 'the', 'this', 'that', 'with', 'from', 'was', 'his', 'her', 'not']; // "and" sounds like नदी
const soundsLike = (list, heard) => list.some((w) => sound(w).length >= 2 && !SMALL.includes(w) && heard.some((h) => !SMALL.includes(h) && latin(w) !== latin(h) && sound(h) === sound(w)));

const only = (list) => (list.length === 1 ? list[0] : null);
const has = (text, part) => ` ${text} `.includes(` ${part} `);

// The number said, or null for none or for two different ones.
function numberIn(said, count) {
  // Digits of every script: २ and ২ are 2.
  const heard = said.split(' ').map((w) => (/^\p{Nd}$/u.test(w) ? String(digit(w)) : w));
  const beside = heard.some((w) => NUMBER_WORDS.includes(w));
  const found = new Set();
  heard.forEach((w) => {
    const place = ORDINALS.findIndex((l) => l.includes(w));
    if (place >= 0) found.add(place);
    const n = NUMBERS.findIndex((l) => l.includes(w));
    if (n >= 0 && (beside || heard.length === 1)) found.add(n);
  });
  const n = only([...found]);
  return n !== null && n < count ? n : null;
}
// Every script's digits sit together in order, so count back to its zero.
function digit(ch) {
  let n = 0;
  for (let c = ch.codePointAt(0) - 1; n < 9 && /\p{Nd}/u.test(String.fromCodePoint(c)); c--) n++;
  return n;
}

// `choices` is a list of [answer, the same in the child's language].
export function whichAnswer(choices, transcript) {
  const said = plain(transcript);
  if (!said) return null;
  const all = choices.map((_, i) => i);
  const forms = choices.map((c) => [c[0], c[1]].map(plain).filter(Boolean));

  // 1. Exactly the answer.
  const exact = all.filter((i) => forms[i].includes(said));
  if (exact.length) return only(exact);
  // One or two letters are more often noise than a word. A digit is not.
  if ([...said].length <= 2 && !/^\p{Nd}$/u.test(said)) return null;

  const sides = [0, 1].map((s) => choices.map((c) => c[s])).filter((list) => list.every(Boolean));
  const total = all.map((i) => Math.max(0, ...sides.map((list) => scores(list, said)[i])));
  // "Not the kite": which one is meant is anybody's guess.
  const sure = (i) => (i === null || said.split(' ').some((w) => NOT.includes(w) && !forms[i].some((f) => has(f, w))) ? null : i);

  // 2. The answer inside a sentence. "The mango tree" also has "mango" in it:
  // then the longer answer is the one that was said.
  const inside = all.filter((i) => forms[i].some((f) => has(said, f)));
  const longest = inside.filter((i) => !inside.some((k) => k !== i && forms[k].some((f) => has(said, f) && forms[i].some((g) => f !== g && has(f, g)))));
  if (longest.length) return total.some((s, i) => s >= SURE && !inside.includes(i)) ? null : sure(only(longest));

  // 3. A close spelling, clearly ahead of the others.
  const order = all.map((i) => ({ score: total[i], i })).sort((a, b) => b.score - a.score);
  if (order[0].score >= SURE) return order.length < 2 || order[0].score - order[1].score >= CLEAR ? sure(order[0].i) : null;
  const heard = said.split(' ');
  const alikeInSound = all.filter((i) => forms[i].some((f) => soundsLike(f.split(' '), heard)));
  if (alikeInSound.length) return sure(only(alikeInSound));

  // 4. Its number.
  return sure(numberIn(said, choices.length));
}
