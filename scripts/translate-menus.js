'use strict';
// Translates the menus and the ready-made story once, with Sarvam-Translate,
// and says the picture names once, with Bulbul. It spends real credits:
//
//   node scripts/translate-menus.js                 only counts, calls nothing
//   node scripts/translate-menus.js --run           translates what is missing
//   node scripts/translate-menus.js --run --sounds  then the picture names
//   ... --only=bn,ta                                just these languages
//
// A line that comes back wrong (a lost blank like {name}, or the wrong script)
// is asked for once more, and then stays in English and is listed at the end.
const fs = require('node:fs');
const path = require('node:path');
const { createSarvam } = require('../sarvam');
const { rightScript, checkOutput, CHOICES } = require('../guardrails');
const { readyStory, READY_TEXT } = require('../ready-stories');

const ROOT = path.join(__dirname, '..');
const MENUS = path.join(ROOT, 'public/i18n');
const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const write = (f, v) => fs.writeFileSync(f, `${JSON.stringify(v, null, 1)}\n`);
const menuFile = (l) => path.join(MENUS, `${l}.json`);

// Written by hand: the app's name, and family words, which differ too much
// between languages to translate. [Nani, Dadi, Nana, Dada], then what the
// Family screen shows where one word covers both sides of the family.
const FIXED = {
  bn: { app: 'নানি-কাহানি', elders: ['দিদা', 'ঠাকুমা', 'দাদু', 'ঠাকুরদা'] },
  gu: { app: 'નાની-કહાની', elders: ['નાની', 'દાદી', 'નાના', 'દાદા'] },
  kn: { app: 'ನಾನಿ-ಕಹಾನಿ', elders: ['ಅಜ್ಜಿ', 'ಅಜ್ಜಿ', 'ಅಜ್ಜ', 'ಅಜ್ಜ'], pick: ['ಅಜ್ಜಿ (ತಾಯಿಯ ತಾಯಿ)', 'ಅಜ್ಜಿ (ತಂದೆಯ ತಾಯಿ)', 'ಅಜ್ಜ (ತಾಯಿಯ ತಂದೆ)', 'ಅಜ್ಜ (ತಂದೆಯ ತಂದೆ)'] },
  ml: { app: 'നാനി-കഹാനി', elders: ['അമ്മമ്മ', 'അച്ഛമ്മ', 'മുത്തച്ഛൻ', 'മുത്തച്ഛൻ'], pick: ['അമ്മമ്മ', 'അച്ഛമ്മ', 'മുത്തച്ഛൻ (അമ്മയുടെ അച്ഛൻ)', 'മുത്തച്ഛൻ (അച്ഛന്റെ അച്ഛൻ)'] },
  mr: { app: 'नानी-कहानी', elders: ['आजी', 'आजी', 'आजोबा', 'आजोबा'], pick: ['आजी (आईची आई)', 'आजी (वडिलांची आई)', 'आजोबा (आईचे वडील)', 'आजोबा (वडिलांचे वडील)'] },
  od: { app: 'ନାନୀ-କାହାଣୀ', elders: ['ଆଈ', 'ଜେଜେମା', 'ଅଜା', 'ଜେଜେବାପା'] },
  pa: { app: 'ਨਾਨੀ-ਕਹਾਣੀ', elders: ['ਨਾਨੀ', 'ਦਾਦੀ', 'ਨਾਨਾ', 'ਦਾਦਾ'] },
  ta: { app: 'நானி-கஹானி', elders: ['பாட்டி', 'பாட்டி', 'தாத்தா', 'தாத்தா'], pick: ['பாட்டி (அம்மாவின் அம்மா)', 'பாட்டி (அப்பாவின் அம்மா)', 'தாத்தா (அம்மாவின் அப்பா)', 'தாத்தா (அப்பாவின் அப்பா)'] },
  te: { app: 'నానీ-కహానీ', elders: ['అమ్మమ్మ', 'నానమ్మ', 'తాతయ్య', 'తాతయ్య'], pick: ['అమ్మమ్మ', 'నానమ్మ', 'తాతయ్య (అమ్మ తండ్రి)', 'తాతయ్య (నాన్న తండ్రి)'] },
  mai: { app: 'नानी-कहानी', elders: ['नानी', 'दादी', 'नाना', 'दादा'] },
};
function fixedWords(l) {
  const out = { app: FIXED[l].app };
  ['nani', 'dadi', 'nana', 'dada'].forEach((e, i) => {
    out[`elder.${e}`] = FIXED[l].elders[i];
    out[`elder.${e}.pick`] = (FIXED[l].pick || FIXED[l].elders)[i];
  });
  return out;
}
const blanks = (s) => (s.match(/\{\w+\}/g) || []).sort().join();

// Maithili is closest to Hindi; the others start from the English menu.
const source = (l) => (l === 'mai' ? 'hi' : 'en');

const MAX = 1800; // characters in one call; Sarvam allows 2000
function batches(lines) {
  const out = [[]];
  let size = 0;
  for (const line of lines) {
    const n = line.length + 6;
    if (out.at(-1).length && (size + n > MAX || out.at(-1).length >= 40)) { out.push([]); size = 0; }
    out.at(-1).push(line);
    size += n;
  }
  return out;
}
const sent = (lines) => batches(lines).reduce((n, b) => n + b.map((l, i) => `[${i + 1}] ${l}`).join('\n').length, 0);

const storyLines = (s) => [s.title, ...s.pages, ...s.words, ...s.questions.flatMap(([q, c]) => [q, ...c]), s.ask, s.idea];
function storyFrom(back, s) {
  let i = 0;
  return { title: back[i++], pages: s.pages.map(() => back[i++]), words: s.words.map(() => back[i++]), questions: s.questions.map(([, c]) => [back[i++], c.map(() => back[i++])]), ask: back[i++], idea: back[i++] };
}

async function main() {
  const args = process.argv.slice(2);
  const only = args.find((a) => a.startsWith('--only='))?.slice(7).split(',');
  const langs = Object.keys(FIXED).filter((l) => !only || only.includes(l));
  const run = args.includes('--run');
  const todoMenus = langs.filter((l) => !fs.existsSync(menuFile(l)));
  const todoStories = langs.filter((l) => !READY_TEXT[`${l}-IN`]);
  const names = [...Object.values(CHOICES).flatMap((k) => Object.keys(k)), 'surprise'];
  const soundFile = (l, id) => path.join(ROOT, `public/audio/choices/${l}-${id}.wav`);
  const todoSounds = langs.filter((l) => l !== 'mai').flatMap((l) => names.filter((id) => !fs.existsSync(soundFile(l, id))).map((id) => [l, id]));
  const menuLines = (l) => Object.entries(read(menuFile(source(l)))).filter(([k]) => !(k in fixedWords(l)));
  const chars = todoMenus.reduce((n, l) => n + sent(menuLines(l).map(([, v]) => v)), 0) + todoStories.reduce((n, l) => n + sent(storyLines(READY_TEXT[`${source(l)}-IN`])), 0);
  const calls = todoMenus.reduce((n, l) => n + batches(menuLines(l).map(([, v]) => v)).length, 0) + todoStories.length;
  console.log(`To translate: ${todoMenus.length} menus and ${todoStories.length} stories, ${calls} calls, ${chars} characters, about Rs ${(chars * 2 / 1000).toFixed(0)} before tax.`);
  console.log(`To say: ${todoSounds.length} picture names, about Rs ${(todoSounds.length * 10 * 3 / 1000).toFixed(0)} before tax.`);
  if (!run) return console.log('Nothing was called. Add --run to do it.');

  try { process.loadEnvFile(path.join(ROOT, '.env')); } catch { /* use the real environment */ }
  // Never more than a fifth above what was announced.
  let left = Math.ceil(chars * 1.2);
  const sarvam = createSarvam({ apiKey: process.env.SARVAM_API_KEY, baseUrl: process.env.SARVAM_BASE_URL || undefined });
  async function translate(lines, l) {
    left -= sent(lines);
    if (left < 0) throw new Error('stopped: this would cost more than announced');
    return sarvam.translateLines(lines, `${source(l)}-IN`, `${l}-IN`);
  }

  for (const l of todoMenus) {
    const good = (from, to) => typeof to === 'string' && to.trim() && blanks(from) === blanks(to) && (/^\W*$/.test(from.replace(/\{\w+\}/g, '')) || /WhatsApp|AI|Install|Share|Chrome/.test(from) || rightScript(to.replace(/\{\w+\}/g, ''), `${l}-IN`));
    const done = {};
    let wanted = menuLines(l);
    for (let round = 0; round < 2 && wanted.length; round++) {
      let at = 0;
      for (const batch of batches(wanted.map(([, v]) => v))) {
        const part = wanted.slice(at, at + batch.length);
        at += batch.length;
        const back = await translate(batch, l);
        if (back) part.forEach(([k, v], i) => { if (good(v, back[i])) done[k] = back[i]; });
      }
      wanted = wanted.filter(([k]) => !(k in done));
    }
    const en = read(menuFile('en'));
    const fixed = fixedWords(l);
    write(menuFile(l), Object.fromEntries(Object.keys(en).map((k) => [k, fixed[k] ?? done[k] ?? en[k]])));
    const index = read(menuFile('index'));
    index.menus = [...new Set([...index.menus, l])];
    index.unchecked = [...new Set([...index.unchecked, l])];
    write(menuFile('index'), index);
    console.log(`${l}: ${Object.keys(done).length} lines${wanted.length ? `, still in English: ${wanted.map(([k]) => k).join(', ')}` : ''}`);
  }

  const storyFile = path.join(ROOT, 'ready-stories.json');
  for (const l of todoStories) {
    const s = READY_TEXT[`${source(l)}-IN`];
    const back = await translate(storyLines(s), l);
    if (!back) { console.log(`${l}: the ready-made story came back broken, left out`); continue; }
    READY_TEXT[`${l}-IN`] = storyFrom(back, s);
    const bad = checkOutput(readyStory(`${l}-IN`, 'en-IN').lesson, `${l}-IN`, 'en-IN');
    if (bad) { delete READY_TEXT[`${l}-IN`]; console.log(`${l}: the ready-made story failed the checks (${bad}), left out`); continue; }
    const { 'hi-IN': hi, 'en-IN': en, ...others } = READY_TEXT;
    write(storyFile, others);
    console.log(`${l}: ready-made story`);
  }

  if (args.includes('--sounds')) {
    let n = 0;
    const jobs = langs.filter((l) => l !== 'mai' && fs.existsSync(menuFile(l))).flatMap((l) => names.filter((id) => !fs.existsSync(soundFile(l, id))).map((id) => [l, id]));
    const worker = async () => {
      for (let job; (job = jobs.shift());) {
        const [l, id] = job;
        fs.writeFileSync(soundFile(l, id), Buffer.from(await sarvam.speak(read(menuFile(l))[`ch.${id}`], `${l}-IN`), 'base64'));
        n++;
      }
    };
    await Promise.all([worker(), worker(), worker()]);
    console.log(`${n} picture names said`);
  }
}

main().catch((err) => { console.error('Stopped:', err.code || err.message); process.exitCode = 1; });
