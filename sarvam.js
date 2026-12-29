'use strict';
// All calls to Sarvam AI live here. SARVAM_BASE_URL can point at the pretend
// server in test/ so tests never spend credits.

const { randomUUID } = require('node:crypto');
const { isDeepStrictEqual } = require('node:util');
const PRONUNCIATION = require('./pronunciation.json');
const { cleanLesson, cleanTranslation, PICTURES, PLAY, LANGUAGES } = require('./lesson');
const { voiceFor, MOODS } = require('./voices');
const { asData, readVerdict, STORY_RULES, SAFETY_PROMPT, SCRIPTS } = require('./guardrails');

const LANGUAGE_NAMES = {
  'hi-IN': 'Hindi', 'en-IN': 'English', 'bn-IN': 'Bengali', 'gu-IN': 'Gujarati', 'kn-IN': 'Kannada',
  'ml-IN': 'Malayalam', 'mr-IN': 'Marathi', 'od-IN': 'Odia', 'pa-IN': 'Punjabi', 'ta-IN': 'Tamil', 'te-IN': 'Telugu', 'mai-IN': 'Maithili',
};
// How long a story is. Sarvam's free plan answers with 4096 tokens at most,
// and writing that many takes longer than a short answer.
const LENGTHS = {
  short: { pages: '3 to 5 pages', tokens: 2700 },
  long: { pages: '7 or 8 pages', tokens: 4096, timeoutMs: 75000 },
  // Too much for one answer, so it is written in two halves.
  longest: { pages: '6 pages', tokens: 4096, timeoutMs: 75000, half: 6 },
};
const TRANSLATE_CHARS = 2000; // Sarvam-Translate's limit for one request
const ELDER_WORDS = { nani: 'Nani (mother\'s mother)', dadi: 'Dadi (father\'s mother)', nana: 'Nana (mother\'s father)', dada: 'Dada (father\'s father)' };
const LESSON_SHAPE = `{"title":string,"pages":[{"text":string,"picture":string,"play":{"move":string,"air":string,"sound":string,"camera":string}}],"words":[{"word":string,"meaning":string}],"questions":[{"q":string,"choices":[string,string,string],"answer":number}]}`;
const CALL_SHAPE = LESSON_SHAPE.replace(/}$/, ',"ask":string,"idea":string}');
const HALF_SHAPE = `${LESSON_SHAPE.split(',"words"')[0]}}`;
const EXT = { 'audio/webm': 'webm', 'audio/ogg': 'ogg', 'audio/mp4': 'm4a', 'audio/mpeg': 'mp3', 'audio/wav': 'wav', 'audio/aac': 'aac' };

// Sarvam's docs say to try again only after these, and never after 402.
const TRY_AGAIN = [429, 500, 502, 503];
const ATTEMPTS = 3;
// No credits left: waiting a moment cannot help.
const NO_CREDITS = ['insufficient_quota_error', 'seat_budget_exhausted_error'];
const DICT_ID = /^p_[0-9a-f]{8}$/;

class SarvamError extends Error {
  constructor(code, status) { super(code); this.code = code; this.status = status; }
}

// Sarvam's own code for an error: { error: { code, message } }.
async function reasonOf(res) {
  try {
    const { error } = await res.json();
    return typeof error?.code === 'string' && /^[a-z_]{1,60}$/.test(error.code) ? error.code : null;
  } catch { return null; }
}
function errorFor(status, reason) {
  if (status === 402 || NO_CREDITS.includes(reason)) return new SarvamError('no_credits', 503);
  if (reason === 'invalid_api_key_error') return new SarvamError('no_key', 503);
  if (status === 429 || status === 503) return new SarvamError('sarvam_busy', 503);
  return new SarvamError('sarvam_failed', 502);
}

function createSarvam({ apiKey, baseUrl = 'https://api.sarvam.ai', fetchImpl = fetch, timeoutMs = 45000, budget = null, retryMs = 1000, pollMs = 2000, readMs = 60000, now = () => Date.now() } = {}) {
  const base = baseUrl.replace(/\/+$/, '');

  // Counted before every call, against the whole-site daily limit.
  async function spend(kind, n = 1) {
    if (!apiKey) throw new SarvamError('no_key', 503);
    if (budget && !(await budget.take(kind, n))) throw new SarvamError('daily_limit', 429);
  }

  // Every request to Sarvam. All attempts together share one time limit, so a
  // person never waits longer than before. `once` is for a request that must
  // not be sent twice.
  async function call(path, init, { once = false, within = timeoutMs } = {}) {
    const signal = AbortSignal.timeout(within);
    const until = Date.now() + within;
    for (let attempt = 1; ; attempt++) {
      let failed;
      let wait = retryMs * 2 ** (attempt - 1) * (1 + Math.random() / 4);
      try {
        const res = await fetchImpl(base + path, {
          ...init,
          headers: { 'api-subscription-key': apiKey, ...(init.headers || {}) },
          signal,
        });
        if (res.ok) {
          try { return await res.json(); } catch { throw new SarvamError(signal.aborted ? 'sarvam_unreachable' : 'sarvam_failed', 502); }
        }
        const reason = await reasonOf(res);
        failed = errorFor(res.status, reason);
        // Only the status and Sarvam's own short code: never the message,
        // which could repeat what somebody said.
        console.warn('sarvam error:', res.status, reason || 'no code');
        if (!TRY_AGAIN.includes(res.status) || failed.code === 'no_credits') throw failed;
        const asked = Number(res.headers.get('retry-after'));
        if (asked > 0) wait = asked * 1000;
      } catch (err) {
        if (err instanceof SarvamError) throw err;
        failed = new SarvamError('sarvam_unreachable', 502);
        if (signal.aborted) throw failed; // out of time: it may still be working on it
      }
      if (once || attempt >= ATTEMPTS || Date.now() + wait >= until) throw failed;
      await new Promise((r) => setTimeout(r, wait));
    }
  }

  // For a quiz answer the language is known, and the answers on the screen are
  // sent along as hints. For a story Sarvam finds the language itself.
  async function transcribe(pieces, { lang = 'unknown', hints = [], sample = false } = {}) {
    if (sample) await spend('sample', pieces.length);
    await spend('stt', pieces.length);
    const parts = [];
    const langs = {};
    for (const [i, p] of pieces.entries()) {
      const form = new FormData();
      form.append('file', new Blob([p.buf], { type: p.mime }), `piece-${i}.${EXT[p.mime] || 'webm'}`);
      form.append('model', 'saaras:v4');
      form.append('mode', 'transcribe');
      form.append('language_code', lang);
      if (hints.length) form.append('keyterms', JSON.stringify(hints));
      const out = await call('/speech-to-text', { method: 'POST', body: form });
      const text = typeof out.transcript === 'string' ? out.transcript.trim() : '';
      if (text) parts.push(text);
      if (typeof out.language_code === 'string' && LANGUAGES.includes(out.language_code)) {
        langs[out.language_code] = (langs[out.language_code] || 0) + text.length;
      }
    }
    const language = Object.entries(langs).sort((a, b) => b[1] - a[1])[0]?.[0] || null;
    return { transcript: parts.join(' '), language };
  }

  // Extra parts for stories that come from a grandparent.
  function callRules(storyLang) {
    const story = LANGUAGE_NAMES[storyLang] || 'Hindi';
    return [
      `"ask" is one gentle, open question in ${story} that the child can ask the grandparent on a phone call about this story or their own childhood. One short sentence. Do not use a name or say who is asked.`,
      `"idea" is an idea in ${story}, at most 8 words, for the grandparent's next story from their own life. No name.`,
    ];
  }

  // Each of these asks the model once and returns whatever JSON came back.
  // guardrails.js decides if it may be shown.
  function makeLesson({ transcript, storyLang, childLang, elder, length, told }) {
    return askForLesson([
      `You turn a grandparent's spoken story into a short lesson for a child aged 4 to 8.`,
      ...lessonRules(storyLang, childLang, CALL_SHAPE, length),
      ...callRules(storyLang),
      ...(told ? [`They may have spoken another language. Tell the same story in ${LANGUAGE_NAMES[storyLang] || 'Hindi'}.`] : []),
      `Keep the grandparent's own details if the rules allow them. The storyteller is the child's ${elder}.`,
    ], asData('What the grandparent said', transcript.slice(0, 4000)), length);
  }

  // The app writes a new story, the way the child's grandparent might tell it.
  // The topic is only a few words typed or picked by the grandparent.
  async function writeStory({ topic, storyLang, childLang, elder, length }) {
    const who = ELDER_WORDS[elder] || ELDER_WORDS.nani;
    const start = [
      `Write a new, original ${length === 'short' || !length ? 'short ' : ''}story for a child aged 4 to 8, told the way a loving ${who} tells a bedtime story:`,
      `warm and gentle, talking to the child (for example "Listen, my dear", said in the language of the story), everyday words, a small surprise and a happy ending.`,
    ];
    const about = asData('Topic of the story', topic.slice(0, 80));
    if (length === 'longest') {
      const { half } = LENGTHS.longest;
      const first = await askForLesson([...start,
        'Write only the first half now. Start the adventure and stop at a kind, exciting moment. Do not end the story.',
        ...lessonRules(storyLang, childLang, HALF_SHAPE, length, false),
      ], about, length);
      if (!Array.isArray(first?.pages) || !first.pages.length) return null;
      const pages = first.pages.slice(0, half);
      const second = await askForLesson([
        'You are writing a story for a child aged 4 to 8 in two halves. The first half is below. Write the second half, in the same voice.',
        'Go on exactly where it stopped, with the same characters. Something new happens on every page, then a small surprise and a happy ending. "pages" has only the new pages. "title" is the same title.',
        ...lessonRules(storyLang, childLang, CALL_SHAPE, length),
        ...callRules(storyLang),
      ], `${about}\n${asData('First half of the story', JSON.stringify({ title: first.title, pages: pages.map((p) => String(p?.text).slice(0, 300)) }))}`, length);
      if (!Array.isArray(second?.pages) || !second.pages.length) return null;
      return { ...second, title: first.title, pages: [...pages, ...second.pages.slice(0, half)] };
    }
    return askForLesson([
      ...start,
      ...(length === 'long' ? ['Give it a beginning, two or three small adventures that follow from each other, and an ending. Something new happens on every page.'] : []),
      ...lessonRules(storyLang, childLang, CALL_SHAPE, length),
      ...callRules(storyLang),
    ], about, length);
  }

  // A story from a child's picture choices. `scene` is our own text.
  function writeChildStory({ scene, storyLang, childLang }) {
    return askForLesson([
      'Write a new, original short story for a child aged 4 to 8: warm, simple, with a small surprise and a happy ending.',
      'Use a plain storyteller voice. Never say or suggest that a real grandparent or family member is telling it.',
      ...lessonRules(storyLang, childLang),
    ], asData('What the story is about', scene));
  }

  // The second, separate check, by the reasoning model. Only true is a yes.
  async function judgeStory(lesson) {
    const content = await chat({
      model: 'sarvam-105b',
      temperature: 0,
      reasoning_effort: 'low',
      max_tokens: 2000,
      response_format: {
        type: 'json_schema',
        json_schema: { name: 'verdict', strict: true, schema: { type: 'object', properties: { safe: { type: 'boolean' } }, required: ['safe'], additionalProperties: false } },
      },
      messages: [
        { role: 'system', content: SAFETY_PROMPT },
        { role: 'user', content: asData('Story to check', JSON.stringify(lesson, (key, v) => (key === 'play' ? undefined : v))) },
      ],
    });
    return readVerdict(content);
  }

  function lessonRules(storyLang, childLang, shape = LESSON_SHAPE, length = 'short', quiz = true) {
    const story = LANGUAGE_NAMES[storyLang] || 'Hindi';
    const child = LANGUAGE_NAMES[childLang] || 'English';
    const letters = (lang) => `${SCRIPTS[lang] === 'Oriya' ? 'Odia' : SCRIPTS[lang]} letters`;
    return [
      `Reply with JSON only, no other text. Shape:`,
      shape,
      `Rules: ${LENGTHS[length].pages}, each ${length === 'longest' ? '2' : '1 or 2'} short sentences in ${story}, simple words, kind tone.`,
      `"picture" must be one of: ${PICTURES.join(', ')}. Pick the closest one.`,
      `"play" brings the page to life, gently, to fit what happens on it. Choose one name for each: ${Object.entries(PLAY).map(([kind, names]) => `"${kind}": ${names.join(', ')}`).join('; ')}. Vary them from page to page. For a sad or quiet page choose "none".`,
      `Title, pages, words, questions and choices: only ${story}, in ${letters(storyLang)}. Do not mix in words or letters of another language.`,
      ...(quiz ? [
        `5 words from the story in ${story}; "meaning" is a very short meaning in ${child}, in ${letters(childLang)}.`,
        `3 questions in ${story} about the story, 3 short choices each, "answer" is the index (0, 1 or 2) of the right choice.`,
      ] : []),
      ...STORY_RULES,
    ];
  }

  async function askForLesson(system, user, length = 'short') {
    const content = await chat({
      model: 'sarvam-105b-conversations',
      temperature: 0.4,
      max_tokens: LENGTHS[length].tokens,
      messages: [
        { role: 'system', content: system.join('\n') },
        { role: 'user', content: user },
      ],
    }, LENGTHS[length].timeoutMs);
    return parseJson(content);
  }

  async function chat(body, within) {
    await spend('chat');
    const out = await call('/v2/chat/completions', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    }, { within });
    return out?.choices?.[0]?.message?.content;
  }

  // As few translate calls as fit: one for a short story, two or three for a
  // long one. All or nothing, so a story is never half translated.
  async function translateLines(lines, from, to) {
    const groups = [[]];
    let size = 0;
    for (const line of lines) {
      const more = line.length + 6; // its number and the line break
      if (more > TRANSLATE_CHARS) return null;
      if (size + more > TRANSLATE_CHARS) { groups.push([]); size = 0; }
      groups.at(-1).push(line);
      size += more;
    }
    await spend('translate', groups.length);
    const back = await Promise.all(groups.map((g) => translateGroup(g, from, to)));
    return back.includes(null) ? null : back.flat();
  }

  // Each line gets a number, because Sarvam-Translate can join lines into one
  // paragraph.
  async function translateGroup(lines, from, to) {
    const input = lines.map((l, i) => `[${i + 1}] ${l}`).join('\n');
    const out = await call('/translate', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ input, source_language_code: from, target_language_code: to, model: 'sarvam-translate:v1' }),
    });
    return splitNumbered(out.translated_text, lines.length);
  }

  // The lesson in the child's language. Word meanings come from the model,
  // except in Maithili: there the translated word is the meaning.
  async function translateLesson(lesson, from, to) {
    if (!from || !to || from === to) return null;
    const words = to === 'mai-IN';
    const back = await translateLines(linesOf(lesson, { words }), from, to);
    if (!back) return null;
    const t = fromLines(back, lesson, { words });
    if (words) t.words = lesson.words.map((w, i) => ({ word: w.word, meaning: t.words[i] }));
    return cleanTranslation(t, lesson) || null;
  }

  // A whole Maithili lesson from a checked Hindi one, idea and words included.
  async function toMaithili(lesson) {
    const all = { words: true, idea: true };
    const back = await translateLines(linesOf(lesson, all), 'hi-IN', 'mai-IN');
    if (!back) return null;
    const t = fromLines(back, lesson, all);
    t.words = lesson.words.map((w, i) => ({ word: t.words[i], meaning: w.meaning }));
    return cleanLesson(t);
  }

  const postJson = (path, body) => call(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });

  // How the English voice should say Nani, diya, ladoo… (pronunciation.json).
  // The list is saved once in our Sarvam account, which holds 10 at most, so
  // one that is already there is used again. It has only our own words, never
  // anything from a story or a family.
  const DICTIONARY = '/text-to-speech/pronunciation-dictionary';
  let dictionary = null;
  let noDictionaryUntil = 0;
  async function findDictionary() {
    const { dictionaries } = await call(DICTIONARY, { method: 'GET' });
    for (const id of (Array.isArray(dictionaries) ? dictionaries : []).filter((d) => DICT_ID.test(d))) {
      const saved = await call(`${DICTIONARY}/${id}`, { method: 'GET' }).catch(() => null);
      if (saved && isDeepStrictEqual(saved.pronunciations, PRONUNCIATION.pronunciations)) return id;
    }
    const form = new FormData();
    form.append('file', new Blob([JSON.stringify(PRONUNCIATION)], { type: 'application/json' }), 'nani-kahani.json');
    const { dictionary_id: id } = await call(DICTIONARY, { method: 'POST', body: form }, { once: true });
    if (!DICT_ID.test(id)) throw new SarvamError('sarvam_failed', 502);
    return id;
  }
  // Reading aloud never fails because of the list: without it, the voice just
  // says the words its own way, and the list is tried again in an hour.
  function dropDictionary() { dictionary = null; noDictionaryUntil = now() + 60 * 60 * 1000; return null; }
  function dictionaryFor(lang) {
    if (!PRONUNCIATION.pronunciations[lang] || now() < noDictionaryUntil) return null;
    dictionary = dictionary || findDictionary().catch(dropDictionary);
    return dictionary;
  }

  // `speaker` is a voice somebody picked. Without one it follows the language
  // and the grandparent. `mood` sets the speed and the feeling (voices.js).
  async function speak(text, lang, elder, { speaker = null, mood = 'plain' } = {}) {
    const body = { text, language_code: lang, model: 'bulbul:v3', ...MOODS[mood] };
    const who = speaker || voiceFor(elder, lang);
    if (who) body.speaker = who;
    await spend('tts');
    const dict = await dictionaryFor(lang);
    let out;
    try {
      out = await postJson('/text-to-speech', dict ? { ...body, dict_id: dict } : body);
    } catch (err) {
      if (!dict || err.code !== 'sarvam_failed') throw err;
      dropDictionary();
      await spend('tts');
      out = await postJson('/text-to-speech', body);
    }
    const audio = Array.isArray(out.audios) && typeof out.audios[0] === 'string' ? out.audios[0] : null;
    if (!audio) throw new SarvamError('sarvam_failed', 502);
    return audio;
  }

  // Pages of an approved story, read in a copy of the grandparent's voice.
  // The sample goes along with each call: no voice is saved at Sarvam's side.
  async function speakInCopy(texts, lang, sample) {
    await spend('clone', texts.length);
    const one = async (text) => {
      const form = new FormData();
      form.append('ref_audio', new Blob([sample.buf], { type: sample.mime }), 'sample.wav');
      form.append('text', text);
      form.append('language_code', lang);
      form.append('output_audio_codec', 'mp3');
      form.append('remove_background_noise', 'true');
      const out = await call('/voices/clone', { method: 'POST', body: form });
      if (typeof out.audio_b64 !== 'string' || !out.audio_b64) throw new SarvamError('sarvam_failed', 502);
      return out.audio_b64;
    };
    const audio = [];
    for (let i = 0; i < texts.length; i += 3) audio.push(...await Promise.all(texts.slice(i, i + 3).map(one)));
    return audio;
  }

  // The same words in English letters, for a child who speaks the language but
  // cannot read its script yet.
  async function toLetters(text, lang) {
    await spend('letters');
    const out = await postJson('/transliterate', { input: text, source_language_code: lang, target_language_code: 'en-IN' });
    return typeof out.transliterated_text === 'string' ? out.transliterated_text : '';
  }

  // Which language somebody typed in, also when they used English letters.
  async function detectLanguage(text) {
    await spend('detect');
    const out = await postJson('/text-lid', { input: text.slice(0, 1000) });
    return LANGUAGES.includes(out.language_code) ? out.language_code : null;
  }

  // The text of a photographed letter. Sarvam reads it as a job: send the
  // photo, ask every 2 seconds if it is done, then fetch the words.
  async function readLetter({ buf, mime }, lang) {
    await spend('photo');
    const form = new FormData();
    form.append('file', new Blob([buf], { type: mime }), mime === 'image/png' ? 'letter.png' : 'letter.jpg');
    form.append('language', lang);
    form.append('content_type', 'mixed'); // handwriting, print or both
    form.append('output_format', 'json');
    const { job_id: id } = await call('/doc-ai/v1/job/parse', { method: 'POST', body: form, headers: { 'idempotency-key': randomUUID() } }); // so a second try is not a second job
    if (typeof id !== 'string' || !/^[\w-]{1,100}$/.test(id)) throw new SarvamError('sarvam_failed', 502);
    const until = now() + readMs;
    for (;;) {
      await new Promise((r) => setTimeout(r, pollMs));
      const { status } = await call(`/doc-ai/v1/job/${id}/status`, { method: 'GET' });
      if (status === 'completed' || status === 'partially_completed') break;
      if (status === 'failed' || status === 'rejected') return '';
      if (now() > until) throw new SarvamError('sarvam_busy', 503);
    }
    return textOfPages(await call(`/doc-ai/v1/job/${id}/results`, { method: 'GET' }));
  }

  return { ready: Boolean(apiKey), toLetters, detectLanguage, readLetter, speakInCopy, transcribe, makeLesson, writeStory, writeChildStory, judgeStory, translateLines, translateLesson, toMaithili, speak };
}

// The words on the pages, top to bottom. A table comes as HTML: keep its words.
function textOfPages(out) {
  const list = (x) => (Array.isArray(x) ? x : []);
  return list(out?.documents).flatMap((d) => list(d?.pages))
    .flatMap((p) => list(p?.blocks).filter((b) => typeof b?.text === 'string').sort((a, b) => a.reading_order - b.reading_order))
    .map((b) => b.text.replace(/<[^>]*>/g, ' ').trim()).filter(Boolean).join('\n');
}

// A lesson as a plain list of lines, and back again.
function linesOf(lesson, { words = false, idea = false }) {
  return [lesson.title, ...lesson.pages.map((p) => p.text), ...lesson.questions.flatMap((q) => [q.q, ...q.choices]),
    ...(lesson.ask ? [lesson.ask] : []), ...(idea && lesson.idea ? [lesson.idea] : []), ...(words ? lesson.words.map((w) => w.word) : [])];
}
function fromLines(back, lesson, { words = false, idea = false }) {
  let i = 0;
  return {
    title: back[i++],
    pages: lesson.pages.map((p) => ({ text: back[i++], picture: p.picture, play: p.play })),
    questions: lesson.questions.map((q) => ({ q: back[i++], choices: q.choices.map(() => back[i++]), answer: q.answer })),
    ...(lesson.ask ? { ask: back[i++] } : {}),
    ...(idea && lesson.idea ? { idea: back[i++] } : {}),
    words: words ? lesson.words.map(() => back[i++]) : lesson.words,
  };
}

// Splits "[1] … [2] …" back into pieces, or null if any number is missing or
// out of order. The numbers may come back in the other language's digits.
function splitNumbered(text, count) {
  if (typeof text !== 'string') return null;
  const marks = [...text.matchAll(/\[\s*(\p{Nd}{1,2})\s*\]/gu)];
  if (marks.length !== count) return null;
  const pieces = [];
  for (const [i, m] of marks.entries()) {
    const n = Number([...m[1]].map(digit).join(''));
    const piece = text.slice(m.index + m[0].length, marks[i + 1]?.index).replace(/\s+/g, ' ').trim();
    if (n !== i + 1 || !piece) return null;
    pieces.push(piece);
  }
  return pieces;
}
// Every script's digits sit together in order, so count back to its zero.
function digit(ch) {
  let n = 0;
  for (let c = ch.codePointAt(0) - 1; n < 9 && /\p{Nd}/u.test(String.fromCodePoint(c)); c--) n++;
  return n;
}

// The model sometimes wraps JSON in a code fence or adds a sentence.
function parseJson(content) {
  if (typeof content !== 'string') return null;
  const start = content.indexOf('{');
  const end = content.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  try { return JSON.parse(content.slice(start, end + 1)); } catch { return null; }
}

module.exports = { createSarvam, SarvamError, parseJson, splitNumbered, LANGUAGE_NAMES };
