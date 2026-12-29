'use strict';
const http = require('node:http');
const net = require('node:net');
const fs = require('node:fs');
const path = require('node:path');
const { createSarvam, SarvamError } = require('./sarvam');
const { cleanText, cleanNickname, cleanTranslation, LIMITS, LANGUAGES, VOICE_LANGUAGES, ELDERS, isPlainObject } = require('./lesson');
const { cleanChoices, describeChoices, checkTopic, hideName, checkOutput, makeSafely, createSealer, heardConsent, hasBadKeys, lettersOk } = require('./guardrails');
const { readyStory } = require('./ready-stories');
const { SPEAKERS, HELLO, MOODS } = require('./voices');
const { cleanAudio, cleanPhoto, MAX_RECORDING_BYTES } = require('./audio');
const { createBudget, limitsFromEnv } = require('./budget');

const PUBLIC = path.join(__dirname, 'public');
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8',
  '.png': 'image/png', '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json',
};

// Request limits, shared by every API route.
const BODY_LIMITS = { audio: Math.ceil(MAX_RECORDING_BYTES * 4 / 3) + 64 * 1024, small: 64 * 1024 };
const RATE = { windowMs: 10 * 60 * 1000, sarvam: 40, letters: 80, other: 120 };
// New stories from a child's screen, per day. A visitor can be a whole family
// on one internet connection, so this is above the 3 a day per device.
const CHILD_DAILY = { visitor: 12, share: 6 };
// New visitors counted from one internet connection in a day.
const VISITS_DAILY = 20;
// Copies of a voice, per visitor and day: samples checked, stories read.
const COPY_DAILY = { check: 10, story: 6, hello: 11 };
// Photos of letters read, per visitor and day.
const PHOTOS_DAILY = 8;
// Voices tried out while choosing one, per visitor and day.
const VOICES_TRIED_DAILY = 15;
// About a minute of talking has enough in it for a long story.
const LONG_TRANSCRIPT = 800;
const MAX_SAMPLE_BYTES = 730 * 1024; // 15 seconds of plain sound at 24 kHz
const DAY_MS = 24 * 60 * 60 * 1000;

const SECURITY_HEADERS = {
  'content-security-policy': "default-src 'self'; img-src 'self' data: blob:; media-src 'self' blob: data:; style-src 'self'; font-src 'self'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
  'permissions-policy': 'microphone=(self), camera=(), geolocation=()',
  'cross-origin-opener-policy': 'same-origin',
};

class HttpError extends Error {
  constructor(status, code) { super(code); this.status = status; this.code = code; }
}

function createRateLimiter(now) {
  const hits = new Map();
  return function allow(key, max, windowMs = RATE.windowMs) {
    const t = now();
    const list = (hits.get(key) || []).filter((x) => t - x < windowMs);
    if (list.length >= max) { hits.set(key, list); return false; }
    list.push(t);
    hits.set(key, list);
    if (hits.size > 5000) for (const k of hits.keys()) { hits.delete(k); if (hits.size < 4000) break; }
    return true;
  };
}

function readJson(req, max) {
  return new Promise((resolve, reject) => {
    const type = String(req.headers['content-type'] || '');
    if (!type.startsWith('application/json')) { req.resume(); return reject(new HttpError(415, 'bad_request')); }
    const declared = Number(req.headers['content-length'] || 0);
    if (declared > max) { req.resume(); return reject(new HttpError(413, 'too_big')); }
    const chunks = [];
    let size = 0;
    req.on('data', (c) => {
      size += c.length;
      if (size > max) { req.destroy(); reject(new HttpError(413, 'too_big')); } else chunks.push(c);
    });
    req.on('end', () => {
      let body;
      try { body = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { return reject(new HttpError(400, 'bad_request')); }
      if (hasBadKeys(body)) return reject(new HttpError(400, 'bad_request'));
      resolve(body);
    });
    req.on('error', () => reject(new HttpError(400, 'bad_request')));
  });
}

function send(res, status, body, extra = {}) {
  const data = JSON.stringify(body);
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...SECURITY_HEADERS, ...extra });
  res.end(data);
}

function createApp({ sarvam, shares = null, now = () => Date.now(), trustProxy = false, secret = '' } = {}) {
  const sealer = createSealer(secret);
  let shareRoutes = null;
  const allow = createRateLimiter(now);
  const speakCache = new Map();
  const lettersCache = new Map();
  const indexHtml = () => fs.readFileSync(path.join(PUBLIC, 'index.html'));

  function clientIp(req) {
    if (trustProxy) {
      const fwd = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
      // A visitor may be able to fake this header, so the daily limits in
      // budget.js are what really protects the credits.
      if (net.isIP(fwd)) return fwd;
    }
    return req.socket.remoteAddress || 'unknown';
  }

  function limit(req, bucket) {
    if (!allow(`${bucket}:${clientIp(req)}`, RATE[bucket])) throw new HttpError(429, 'slow_down');
  }

  const routes = [];
  const route = (method, pattern, handler, headers = {}) => routes.push({ method, pattern, handler, headers });

  // A real grandparent's recording of the sample story, if one was added.
  const hasSampleVoice = () => fs.existsSync(path.join(PUBLIC, 'audio', 'sample-nani.mp3'));
  route('GET', /^\/api\/config$/, async () => ({ sharing: Boolean(shares && shares.enabled), making: sarvam.ready, version: require('./package.json').version, sampleVoice: hasSampleVoice(), copying: sarvam.ready }));

  // How many browsers have opened the site. The browser says if it is new;
  // only the total is stored, nothing about who came.
  route('POST', /^\/api\/visit$/, async (req) => {
    limit(req, 'other');
    const body = await readJson(req, BODY_LIMITS.small);
    if (!isPlainObject(body) || typeof body.first !== 'boolean') throw new HttpError(400, 'bad_request');
    if (!shares || !shares.enabled) return { visitors: null, counted: false };
    const counted = body.first && allow(`visit:${clientIp(req)}`, VISITS_DAILY, DAY_MS);
    try {
      return { visitors: await shares.countUp('visitors', counted ? 1 : 0, null), counted };
    } catch { return { visitors: null, counted: false }; }
  });

  // Step 1 of making a lesson: "Hearing your story". Also used, with a
  // single short piece, to hear a child's spoken answer. Nothing is stored.
  route('POST', /^\/api\/transcribe$/, async (req) => {
    limit(req, 'sarvam');
    const body = await readJson(req, BODY_LIMITS.audio);
    if (!isPlainObject(body)) throw new HttpError(400, 'bad_request');
    const answer = body.purpose === 'answer';
    const audio = cleanAudio(body.audio, answer ? 1024 * 1024 : MAX_RECORDING_BYTES);
    if (audio.error) throw new HttpError(audio.error === 'audio_too_big' ? 413 : 400, audio.error);
    if (answer && audio.pieces.length > 1) throw new HttpError(400, 'bad_audio');
    let how;
    if (answer) {
      const hints = (Array.isArray(body.hints) ? body.hints : []).slice(0, 6).map((h) => cleanText(h, LIMITS.choice)).filter(Boolean);
      how = { lang: LANGUAGES.includes(body.lang) ? body.lang : undefined, hints, sample: body.sample === true };
    }
    const out = await sarvam.transcribe(audio.pieces, how);
    if (!out.transcript) throw new HttpError(422, 'no_speech');
    return { transcript: [...out.transcript].slice(0, 4000).join(''), language: out.language };
  });

  // Every AI-made story goes through here: written, checked twice, translated,
  // then signed, so later requests can prove the server approved it.
  const log = (reason) => console.warn('story blocked:', reason);
  async function approve(write, { storyLang, childLang, written, letter = false, told = false }) {
    // The model writes in Hindi where Maithili is wanted (see lesson.js).
    const viaHindi = (l) => (l === 'mai-IN' ? 'hi-IN' : l);
    const model = { storyLang: viaHindi(storyLang), childLang: viaHindi(childLang) };
    const made = await makeSafely({ write: () => write(model), judge: sarvam.judgeStory, ...model, log, now });
    let story;
    if (made.lesson) {
      const from = model.storyLang;
      const translate = async () => {
        // A Maithili story comes from Hindi, so its Hindi version is ready.
        if (storyLang === 'mai-IN' && childLang === 'hi-IN') return cleanTranslation({ ...made.lesson, words: made.lesson.words }, made.lesson);
        if (storyLang === childLang) return null;
        let t = null;
        try { t = await sarvam.translateLesson(made.lesson, from, childLang); } catch { t = null; }
        // A translation that fails the checks is left out; the story itself passed.
        const bad = t && checkOutput({ ...t, words: childLang === 'mai-IN' ? t.words.map((w) => ({ word: w.meaning })) : [] }, childLang, childLang);
        if (bad) { log('translation'); t = null; }
        return t;
      };
      const toMaithili = async () => {
        let m = null;
        try { m = await sarvam.toMaithili(made.lesson); } catch { m = null; }
        if (m && checkOutput(m, 'mai-IN', model.childLang)) { log('translation'); m = null; }
        return m;
      };
      const [translation, maithili] = await Promise.all([translate(), storyLang === 'mai-IN' ? toMaithili() : null]);
      story = { lesson: made.lesson, translation, storyLang: from, childLang, written, ready: false, ...(letter ? { letter } : {}), ...(told ? { told } : {}) };
      if (childLang === 'mai-IN' && translation) story.lesson = { ...made.lesson, words: translation.words };
      if (maithili) {
        const { pages, words, ask } = made.lesson;
        Object.assign(story, { lesson: maithili, storyLang, voice: { pages: pages.map((p) => p.text), words: words.map((w) => w.word), ask: ask || null } });
        if (translation) translation.words = maithili.words;
      } else if (storyLang === 'mai-IN') {
        story.instead = true; // still a good story, but in Hindi
        if (childLang === 'hi-IN') story.translation = null;
      }
    } else if (written && !letter && !told) {
      story = { ...readyStory(storyLang, childLang), written: true, ready: true };
    } else {
      if (made.error) throw made.error;
      throw new HttpError(422, 'not_safe'); // never swap a grandparent's own story
    }
    return { ...story, seal: sealer.seal(story), passes: sealer.passes(story) };
  }

  const pick = (list, value) => (list.includes(value) ? value : null);

  // Step 2: "Making pictures and questions".
  route('POST', /^\/api\/lesson$/, async (req) => {
    limit(req, 'sarvam');
    const body = await readJson(req, BODY_LIMITS.small);
    if (!isPlainObject(body)) throw new HttpError(400, 'bad_request');
    const transcript = cleanText(body.transcript, 4000);
    const elder = pick(ELDERS, body.elder);
    const childLang = pick(LANGUAGES, body.childLang);
    const storyLang = pick(LANGUAGES, body.storyLang) || 'hi-IN';
    const nickname = cleanNickname(body.nickname);
    if (!transcript || !elder || !childLang || nickname === null) throw new HttpError(400, 'bad_request');
    const ask = { transcript: hideName(transcript, nickname), storyLang, childLang, elder, length: [...transcript].length >= LONG_TRANSCRIPT ? 'long' : 'short' };
    // From a letter there is no recording, so the computer voice reads it.
    if (body.letter !== undefined && typeof body.letter !== 'boolean') throw new HttpError(400, 'bad_request');
    const letter = body.letter === true;
    // Told aloud, but wanted in another language: the recording is not sent
    // along, and a copy of their voice or the computer voice reads it.
    if (body.told !== undefined && typeof body.told !== 'boolean') throw new HttpError(400, 'bad_request');
    const told = body.told === true && !letter;
    return approve((model) => sarvam.makeLesson({ ...ask, ...model, told }), { storyLang, childLang, written: letter || told, letter, told });
  });

  // A photo of a grandparent's letter becomes text. They read and correct it
  // first; only then is a lesson made, by the route above, with every check.
  // The photo is not stored here.
  route('POST', /^\/api\/letter$/, async (req) => {
    limit(req, 'sarvam');
    const body = await readJson(req, BODY_LIMITS.audio);
    if (!isPlainObject(body) || body.agree !== true) throw new HttpError(400, 'bad_request');
    const lang = pick(LANGUAGES, body.lang);
    if (!lang) throw new HttpError(400, 'bad_request');
    const photo = cleanPhoto(body.photo);
    if (photo.error) throw new HttpError(photo.error === 'photo_too_big' ? 413 : 400, photo.error);
    if (!allow(`photo:${clientIp(req)}`, PHOTOS_DAILY, DAY_MS)) throw new HttpError(429, 'daily_limit');
    const text = cleanText(await sarvam.readLetter(photo, lang), 4000);
    if (!text) throw new HttpError(422, 'letter_unread');
    return { text };
  });

  // Which language is this idea typed in? Only used to choose the story's
  // language on the screen, so not knowing is a fine answer.
  route('POST', /^\/api\/which-language$/, async (req) => {
    limit(req, 'sarvam');
    const body = await readJson(req, BODY_LIMITS.small);
    const text = isPlainObject(body) ? cleanText(body.text, 80) : null;
    if (!text) throw new HttpError(400, 'bad_request');
    return { language: await sarvam.detectLanguage(text) };
  });

  // The other way to make a lesson: the app writes the story from a topic.
  route('POST', /^\/api\/write-story$/, async (req) => {
    limit(req, 'sarvam');
    const body = await readJson(req, BODY_LIMITS.small);
    if (!isPlainObject(body)) throw new HttpError(400, 'bad_request');
    const topic = cleanText(body.topic, 80);
    const elder = pick(ELDERS, body.elder);
    const childLang = pick(LANGUAGES, body.childLang);
    const storyLang = pick(LANGUAGES, body.storyLang);
    const nickname = cleanNickname(body.nickname);
    const length = body.length === undefined ? 'short' : pick(['short', 'long', 'longest'], body.length);
    if (!topic || !elder || !childLang || !storyLang || !length || nickname === null) throw new HttpError(400, 'bad_request');
    if (checkTopic(topic)) { log('topic'); throw new HttpError(422, 'unsafe_topic'); }
    const ask = { topic: hideName(topic, nickname), storyLang, childLang, elder, length };
    return approve((model) => sarvam.writeStory({ ...ask, ...model }), { storyLang, childLang, written: true });
  });

  // A child's story. Only ids from our own lists: any other field is refused,
  // so no typed text can come from a child's screen.
  const CHILD_FIELDS = ['who', 'where', 'what', 'storyLang', 'childLang', 'share'];
  route('POST', /^\/api\/child-story$/, async (req) => {
    const body = await readJson(req, BODY_LIMITS.small);
    if (!isPlainObject(body) || !Object.keys(body).every((k) => CHILD_FIELDS.includes(k))) throw new HttpError(400, 'bad_request');
    const choices = cleanChoices(body);
    const storyLang = pick(LANGUAGES, body.storyLang);
    const childLang = pick(LANGUAGES, body.childLang);
    if (!choices || !storyLang || !childLang) throw new HttpError(400, 'bad_request');
    if (body.share !== undefined) {
      if (typeof body.share !== 'string' || !shareRoutes) throw new HttpError(400, 'bad_request');
      limit(req, 'other');
      const doc = await shareRoutes.live(body.share); // 404 for a wrong or ended link
      if (doc.makeStory === false) throw new HttpError(403, 'making_off');
    }
    limit(req, 'sarvam');
    if (!allow(`child:${clientIp(req)}`, CHILD_DAILY.visitor, DAY_MS)) throw new HttpError(429, 'child_limit');
    if (body.share !== undefined && !allow(`child-share:${body.share}`, CHILD_DAILY.share, DAY_MS)) throw new HttpError(429, 'child_limit');
    const scene = describeChoices(choices);
    return approve((model) => sarvam.writeChildStory({ scene, ...model }), { storyLang, childLang, written: true });
  });

  // Read a word or a page aloud, in the voice picked for the elder.
  // Only text from a story this server approved, proved by its pass.
  // Cached so the same text costs one call.
  const videos = JSON.parse(fs.readFileSync(path.join(PUBLIC, 'videos.json'), 'utf8')).videos;
  const sample = JSON.parse(fs.readFileSync(path.join(PUBLIC, 'sample.json'), 'utf8'));
  // The names of our own stories, for the speaker button on the story shelf.
  const ownTitle = (text, lang) => (lang === sample.storyLang && text === sample.lesson.title) || (lang === 'hi-IN' && videos.some((v) => v.title === text));
  route('POST', /^\/api\/speak$/, async (req) => {
    const body = await readJson(req, BODY_LIMITS.small);
    if (!isPlainObject(body)) throw new HttpError(400, 'bad_request');
    const text = cleanText(body.text, 300);
    const lang = VOICE_LANGUAGES.includes(body.lang) ? body.lang : null;
    const elder = body.elder === undefined ? null : ELDERS.includes(body.elder) ? body.elder : false;
    const speaker = body.speaker === undefined ? null : pick(SPEAKERS, body.speaker);
    const mood = body.mood === undefined ? 'plain' : pick(Object.keys(MOODS), body.mood);
    if (!text || !lang || elder === false || !mood || (body.speaker !== undefined && !speaker)) throw new HttpError(400, 'bad_request');
    if (!ownTitle(text, lang) && !sealer.checkPass(body.pass, text, lang)) throw new HttpError(403, 'not_approved');
    return { audio: await readAloud(req, text, lang, elder, { speaker, mood }) };
  });

  async function readAloud(req, text, lang, elder, how, allowed = () => {}) {
    const key = [lang, elder || '', how.speaker || '', how.mood, text].join('|');
    if (speakCache.has(key)) return speakCache.get(key);
    allowed();
    limit(req, 'sarvam');
    const audio = await sarvam.speak(text, lang, elder, how);
    speakCache.set(key, audio);
    if (speakCache.size > 300) speakCache.delete(speakCache.keys().next().value);
    return audio;
  }

  // Try a voice before choosing it. It always says our own short greeting, so
  // nobody can make it say anything else.
  route('POST', /^\/api\/try-voice$/, async (req) => {
    const body = await readJson(req, BODY_LIMITS.small);
    if (!isPlainObject(body)) throw new HttpError(400, 'bad_request');
    const lang = pick(VOICE_LANGUAGES, body.lang);
    const elder = pick(ELDERS, body.elder);
    const speaker = body.speaker === undefined ? null : pick(SPEAKERS, body.speaker);
    if (!lang || !elder || (body.speaker !== undefined && !speaker)) throw new HttpError(400, 'bad_request');
    return { audio: await readAloud(req, HELLO[lang], lang, speaker ? null : elder, { speaker, mood: 'plain' }, () => {
      if (!allow(`try-voice:${clientIp(req)}`, VOICES_TRIED_DAILY, DAY_MS)) throw new HttpError(429, 'daily_limit');
    }) };
  });

  // A page or a word in English letters. Only for approved text, like
  // /api/speak, or the words of the stories that ship with the app.
  const inSample = (text, lang) => (lang === sample.storyLang && [...sample.lesson.pages.map((p) => p.text), ...sample.lesson.words.map((w) => w.word)].includes(text))
    || (lang === 'hi-IN' && videos.some((v) => v.pages.some((p) => p.hi === text)));
  route('POST', /^\/api\/letters$/, async (req) => {
    limit(req, 'letters');
    const body = await readJson(req, BODY_LIMITS.small);
    if (!isPlainObject(body)) throw new HttpError(400, 'bad_request');
    const text = cleanText(body.text, LIMITS.pageText);
    const lang = pick(VOICE_LANGUAGES, body.lang);
    if (!text || !lang || lang === 'en-IN') throw new HttpError(400, 'bad_request');
    if (!inSample(text, lang) && !sealer.checkPass(body.pass, text, lang)) throw new HttpError(403, 'not_approved');
    const key = `${lang}|${text}`;
    if (!lettersCache.has(key)) {
      const letters = cleanText(await sarvam.toLetters(text, lang), 600);
      if (!letters || !lettersOk(letters)) throw new HttpError(502, 'sarvam_failed');
      lettersCache.set(key, letters);
      if (lettersCache.size > 1000) lettersCache.delete(lettersCache.keys().next().value);
    }
    return { letters: lettersCache.get(key) };
  });

  // A copy of a grandparent's voice. First they read a consent sentence aloud:
  // the recording is the sample, and it only counts if that sentence is heard.
  // So a clip of somebody who never agreed is refused. Nothing is stored here.
  // There is one sentence for each language, and the browser shows the same file.
  const consent = JSON.parse(fs.readFileSync(path.join(PUBLIC, 'consent.json'), 'utf8'));
  const sampleFrom = (input) => {
    const audio = cleanAudio(input, MAX_SAMPLE_BYTES);
    if (audio.error) throw new HttpError(audio.error === 'audio_too_big' ? 413 : 400, audio.error);
    if (audio.pieces.length !== 1 || audio.pieces[0].mime !== 'audio/wav') throw new HttpError(400, 'bad_audio');
    return audio.pieces[0];
  };

  route('POST', /^\/api\/voice-check$/, async (req) => {
    limit(req, 'sarvam');
    const body = await readJson(req, BODY_LIMITS.audio);
    if (!isPlainObject(body) || body.consent !== true) throw new HttpError(400, 'bad_request');
    const lang = pick(VOICE_LANGUAGES, body.lang);
    if (!lang) throw new HttpError(400, 'bad_request');
    const sample = sampleFrom(body.sample);
    if (!allow(`voice-check:${clientIp(req)}`, COPY_DAILY.check, DAY_MS)) throw new HttpError(429, 'daily_limit');
    const { transcript } = await sarvam.transcribe([sample], { lang });
    if (!transcript || !heardConsent(transcript, consent[lang])) throw new HttpError(422, 'no_consent');
    return { pass: sealer.voicePass(sample.buf) };
  });

  // Hear the copy in any of its languages. Like try-voice, it only ever says
  // our own short greeting.
  route('POST', /^\/api\/try-copy$/, async (req) => {
    limit(req, 'sarvam');
    const body = await readJson(req, BODY_LIMITS.audio);
    if (!isPlainObject(body)) throw new HttpError(400, 'bad_request');
    const lang = pick(VOICE_LANGUAGES, body.lang);
    if (!lang) throw new HttpError(400, 'bad_request');
    const sample = sampleFrom(body.sample);
    if (!sealer.checkVoice(body.voicePass, sample.buf)) throw new HttpError(403, 'no_consent');
    if (!allow(`try-copy:${clientIp(req)}`, COPY_DAILY.hello, DAY_MS)) throw new HttpError(429, 'daily_limit');
    const made = cleanAudio((await sarvam.speakInCopy([HELLO[lang]], lang, sample)).map((data) => ({ mime: 'audio/mpeg', data })));
    if (made.error) throw new HttpError(502, 'sarvam_failed');
    return { mime: made.pieces[0].mime, audio: made.pieces[0].buf.toString('base64') };
  });

  route('POST', /^\/api\/voice-copy$/, async (req) => {
    limit(req, 'sarvam');
    const body = await readJson(req, BODY_LIMITS.audio);
    if (!isPlainObject(body)) throw new HttpError(400, 'bad_request');
    const sample = sampleFrom(body.sample);
    if (!sealer.checkVoice(body.voicePass, sample.buf)) throw new HttpError(403, 'no_consent');
    const lang = VOICE_LANGUAGES.includes(body.lang) ? body.lang : null;
    const pages = Array.isArray(body.pages) && body.pages.length > 0 && body.pages.length <= LIMITS.pages ? body.pages : null;
    if (!lang || !pages || !pages.every(isPlainObject)) throw new HttpError(400, 'bad_request');
    const texts = pages.map((p) => cleanText(p.text, 300));
    if (!texts.every((text, i) => text && sealer.checkPass(pages[i].pass, text, lang))) throw new HttpError(403, 'not_approved');
    if (!allow(`voice-copy:${clientIp(req)}`, COPY_DAILY.story, DAY_MS)) throw new HttpError(429, 'daily_limit');
    const made = cleanAudio((await sarvam.speakInCopy(texts, lang, sample)).map((data) => ({ mime: 'audio/mpeg', data })));
    if (made.error) throw new HttpError(502, 'sarvam_failed');
    return {
      pages: made.pieces.map((p) => ({ mime: p.mime, data: p.buf.toString('base64') })),
      seal: sealer.copySeal(texts, lang, made.pieces.map((p) => p.buf)),
    };
  });

  if (shares && shares.enabled) {
    shareRoutes = require('./share-routes').addShareRoutes({ route, shares, sealer, readJson, limit, now, HttpError, BODY_LIMITS });
  } else {
    const off = async (req) => { req.resume(); throw new HttpError(503, 'sharing_off'); };
    for (const m of ['GET', 'POST', 'DELETE']) route(m, /^\/api\/share(\/.*)?$/, off, { 'cache-control': 'no-store', 'x-robots-tag': 'noindex, nofollow' });
  }

  function serveStatic(req, res, pathname) {
    if (pathname === '/' || pathname === '/sample' || pathname === '/videos' || pathname === '/stories' || /^\/s\/[^/]*$/.test(pathname)) {
      const headers = { 'content-type': TYPES['.html'], 'cache-control': 'no-cache', vary: 'accept-language', ...SECURITY_HEADERS };
      // Shared story pages: keep them out of search engines and caches.
      if (pathname.startsWith('/s/')) Object.assign(headers, { 'cache-control': 'no-store', 'x-robots-tag': 'noindex, nofollow' });
      res.writeHead(200, headers);
      // A phone set to Hindi gets its words along with the rest, not after it.
      const hindi = /^hi\b/i.test(req.headers['accept-language'] || '');
      const page = hindi ? String(indexHtml()).replace('</head>', '  <link rel="preload" href="/i18n/hi.json" as="fetch" crossorigin>\n</head>') : indexHtml();
      return res.end(req.method === 'HEAD' ? undefined : page);
    }
    let file;
    try { file = path.join(PUBLIC, path.normalize(decodeURIComponent(pathname))); } catch { file = ''; }
    if (!file.startsWith(PUBLIC + path.sep) || !TYPES[path.extname(file)]) return notFound(res);
    fs.stat(file, (err, st) => {
      if (err || !st.isFile()) return notFound(res);
      const cache = file.endsWith('.woff2') ? 'public, max-age=31536000, immutable' : 'no-cache';
      // A phone that has this file already gets a short "not changed".
      const etag = `W/"${st.size.toString(36)}-${Math.round(st.mtimeMs).toString(36)}"`;
      if (String(req.headers['if-none-match'] || '').split(/,\s*/).includes(etag)) {
        res.writeHead(304, { etag, 'cache-control': cache, ...SECURITY_HEADERS });
        return res.end();
      }
      res.writeHead(200, { 'content-type': TYPES[path.extname(file)], 'content-length': st.size, 'cache-control': cache, etag, ...SECURITY_HEADERS });
      if (req.method === 'HEAD') return res.end();
      fs.createReadStream(file).pipe(res);
    });
  }

  function notFound(res) {
    res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8', ...SECURITY_HEADERS });
    res.end('Not found');
  }

  return async function handler(req, res) {
    let pathname;
    try { pathname = new URL(req.url, 'http://x').pathname; } catch { return notFound(res); }
    if (pathname.startsWith('/api/')) {
      const r = routes.find((x) => x.pattern.test(pathname) && x.method === req.method);
      if (!r) return send(res, 404, { error: 'not_found' });
      try {
        const match = pathname.match(r.pattern);
        const out = await r.handler(req, match);
        const status = out && out.__status ? out.__status : 200;
        if (out && out.__status) delete out.__status;
        send(res, status, out, r.headers);
      } catch (err) {
        if (err instanceof HttpError) return send(res, err.status, { error: err.code }, r.headers);
        if (err instanceof SarvamError) return send(res, err.status, { error: err.code }, r.headers);
        // Log only the error type, never request bodies, keys or links.
        console.error('request failed:', err && err.name, err && err.code);
        send(res, 500, { error: 'server_error' }, r.headers);
      }
      return;
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') return notFound(res);
    serveStatic(req, res, pathname);
  };
}

async function main() {
  try { process.loadEnvFile(path.join(__dirname, '.env')); } catch { /* no .env file: use the real environment */ }
  const { createShares } = require('./db');
  const shares = createShares({ uri: process.env.MONGODB_URI });
  const budget = createBudget({ limits: limitsFromEnv(process.env), store: shares.enabled ? shares : null });
  const sarvam = createSarvam({ apiKey: process.env.SARVAM_API_KEY, baseUrl: process.env.SARVAM_BASE_URL || undefined, budget });
  const handler = createApp({ sarvam, shares, trustProxy: process.env.TRUST_PROXY === '1', secret: process.env.STORY_SECRET || process.env.SARVAM_API_KEY });
  const port = Number(process.env.PORT) || 3000;
  http.createServer(handler).listen(port, '0.0.0.0', () => {
    console.log(`Nani-Kahani is running on http://localhost:${port}`);
    if (!process.env.SARVAM_API_KEY) console.log('SARVAM_API_KEY is not set: making lessons will not work.');
    console.log(shares && shares.enabled ? 'Sharing is on.' : 'Sharing is off (MONGODB_URI is not set).');
  });
}

if (require.main === module) main();

module.exports = { createApp, HttpError, BODY_LIMITS, RATE, CHILD_DAILY, VISITS_DAILY };
