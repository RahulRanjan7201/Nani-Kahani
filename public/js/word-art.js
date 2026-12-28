// Which picture goes with a new word: the page that has the word in it, or one
// of our own drawings of that very thing. Otherwise none: a picture that does
// not match would teach the wrong word.
const NAMES = {
  home: ['home', 'house', 'hut', 'घर', 'मकान', 'झोपड़ी'], tree: ['tree', 'पेड़'], river: ['river', 'नदी'], sun: ['sun', 'सूरज', 'सूर्य'],
  moon: ['moon', 'चाँद', 'चांद', 'चंदा'], cow: ['cow', 'गाय'], bird: ['bird', 'चिड़िया', 'पक्षी'], kite: ['kite', 'पतंग'], food: ['food', 'खाना', 'भोजन'],
  diya: ['lamp', 'diya', 'दीया', 'दीपक', 'दिया'], mango: ['mango', 'mangoes', 'आम'], rain: ['rain', 'बारिश', 'वर्षा'], elephant: ['elephant', 'हाथी'],
  parrot: ['parrot', 'तोता'], girl: ['girl', 'लड़की'], boy: ['boy', 'लड़का'], grandmother: ['grandmother', 'grandma', 'नानी', 'दादी'],
  cloud: ['cloud', 'clouds', 'बादल'], village: ['village', 'गाँव', 'गांव'], train: ['train', 'रेलगाड़ी', 'रेल', 'ट्रेन'], fair: ['fair', 'मेला'], festival: ['festival', 'त्योहार'],
};

const clean = (text) => String(text || '').normalize('NFC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();
// Whole words only: "आम" is not in "आराम".
const has = (text, word) => Boolean(word) && ` ${clean(text)} `.includes(` ${word} `);

export function wordPicture(lesson, i) {
  const { word, meaning } = lesson.words[i];
  const w = clean(word);
  const page = lesson.pages.find((p) => has(p.text, w));
  if (page) return page.picture;
  const names = [w, clean(meaning).replace(/^(a|an|the) /, '')];
  return Object.keys(NAMES).find((pic) => NAMES[pic].some((n) => names.includes(clean(n)))) || null;
}
