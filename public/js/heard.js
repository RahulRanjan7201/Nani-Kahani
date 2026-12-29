// Which answer did the child say? Speech-to-text rarely gives the exact
// spelling on the screen, so words are compared loosely. If two answers fit
// about as well, or none does, the answer is null: a child is never marked
// wrong for a word the app did not hear well.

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

const COUNT = [['1', 'one', 'first', 'पहला', 'पहली', 'एक'], ['2', 'two', 'second', 'दूसरा', 'दूसरी', 'दो'], ['3', 'three', 'third', 'तीसरा', 'तीसरी', 'तीन']].map((l) => l.map(plain));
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

// `choices` is a list of [answer, the same in the child's language].
export function whichAnswer(choices, transcript) {
  const said = plain(transcript);
  if (!said) return null;
  const sides = [0, 1].map((s) => choices.map((c) => c[s])).filter((list) => list.every(Boolean));
  const total = choices.map((_, i) => Math.max(0, ...sides.map((list) => scores(list, said)[i])));
  const order = total.map((score, i) => ({ score, i })).sort((a, b) => b.score - a.score);
  if (order[0].score >= SURE && (order.length < 2 || order[0].score - order[1].score >= CLEAR)) return order[0].i;
  // "Two!": only when no answer was said.
  if (order[0].score >= SURE) return null;
  const n = COUNT.findIndex((names) => names.includes(said));
  return n >= 0 && n < choices.length ? n : null;
}
