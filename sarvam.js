'use strict';
// All calls to Sarvam AI live here. SARVAM_BASE_URL can point at the pretend
// server in test/ so tests never spend credits.

const { cleanLesson, cleanTranslation, PICTURES, LANGUAGES } = require('./lesson');

const LANGUAGE_NAMES = {
  'hi-IN': 'Hindi', 'en-IN': 'English', 'bn-IN': 'Bengali', 'gu-IN': 'Gujarati', 'kn-IN': 'Kannada',
  'ml-IN': 'Malayalam', 'mr-IN': 'Marathi', 'od-IN': 'Odia', 'pa-IN': 'Punjabi', 'ta-IN': 'Tamil', 'te-IN': 'Telugu',
};
const EXT = { 'audio/webm': 'webm', 'audio/ogg': 'ogg', 'audio/mp4': 'm4a', 'audio/mpeg': 'mp3', 'audio/wav': 'wav', 'audio/aac': 'aac' };

class SarvamError extends Error {
  constructor(code, status) { super(code); this.code = code; this.status = status; }
}

function createSarvam({ apiKey, baseUrl = 'https://api.sarvam.ai', fetchImpl = fetch, timeoutMs = 45000 } = {}) {
  const base = baseUrl.replace(/\/+$/, '');

  async function call(path, init) {
    if (!apiKey) throw new SarvamError('no_key', 503);
    let res;
    try {
      res = await fetchImpl(base + path, {
        ...init,
        headers: { 'api-subscription-key': apiKey, ...(init.headers || {}) },
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch {
      throw new SarvamError('sarvam_unreachable', 502);
    }
    if (res.status === 429) throw new SarvamError('sarvam_busy', 503);
    if (!res.ok) throw new SarvamError('sarvam_failed', 502);
    try { return await res.json(); } catch { throw new SarvamError('sarvam_failed', 502); }
  }

  async function transcribe(pieces) {
    const parts = [];
    const langs = {};
    for (const [i, p] of pieces.entries()) {
      const form = new FormData();
      form.append('file', new Blob([p.buf], { type: p.mime }), `piece-${i}.${EXT[p.mime] || 'webm'}`);
      form.append('model', 'saaras:v3');
      form.append('mode', 'transcribe');
      form.append('language_code', 'unknown');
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

  async function makeLesson({ transcript, storyLang, childLang, elder }) {
    const story = LANGUAGE_NAMES[storyLang] || 'Hindi';
    const child = LANGUAGE_NAMES[childLang] || 'English';
    const system = [
      `You turn a grandparent's spoken story into a short lesson for a child aged 4 to 8.`,
      `Reply with JSON only, no other text. Shape:`,
      `{"title":string,"pages":[{"text":string,"picture":string}],"words":[{"word":string,"meaning":string}],"questions":[{"q":string,"choices":[string,string,string],"answer":number}]}`,
      `Rules: 3 to 5 pages, each 1 or 2 short sentences in ${story}, simple words, kind tone, keep the grandparent's own details.`,
      `"picture" must be one of: ${PICTURES.join(', ')}. Pick the closest one.`,
      `5 words from the story in ${story}; "meaning" is a very short meaning in ${child}.`,
      `3 questions in ${story} about the story, 3 short choices each, "answer" is the index (0, 1 or 2) of the right choice.`,
      `The storyteller is the child's ${elder}. Never add scary, violent or unsafe content.`,
    ].join('\n');
    const out = await call('/v1/chat/completions', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        model: 'sarvam-105b-conversations',
        temperature: 0.4,
        max_tokens: 1200,
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: transcript.slice(0, 4000) },
        ],
      }),
    });
    const content = out?.choices?.[0]?.message?.content;
    const lesson = cleanLesson(parseJson(content));
    if (!lesson) throw new SarvamError('lesson_failed', 502);
    return lesson;
  }

  // One translate call for the whole lesson: one line per piece of text.
  async function translateLesson(lesson, from, to) {
    if (!from || !to || from === to) return null;
    const lines = [lesson.title, ...lesson.pages.map((p) => p.text)];
    for (const q of lesson.questions) lines.push(q.q, ...q.choices);
    const input = lines.join('\n');
    if (input.length > 2000) return null;
    const out = await call('/translate', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ input, source_language_code: from, target_language_code: to, model: 'sarvam-translate:v1' }),
    });
    const back = typeof out.translated_text === 'string' ? out.translated_text.split('\n').map((s) => s.trim()).filter(Boolean) : [];
    if (back.length !== lines.length) return null;
    let i = 0;
    const t = {
      title: back[i++],
      pages: lesson.pages.map((p) => ({ text: back[i++], picture: p.picture })),
      words: lesson.words,
      questions: lesson.questions.map((q) => ({ q: back[i++], choices: q.choices.map(() => back[i++]), answer: q.answer })),
    };
    return cleanTranslation(t, lesson) || null;
  }

  async function speak(text, lang) {
    const out = await call('/text-to-speech', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ text, language_code: lang, model: 'bulbul:v3', pace: 0.85 }),
    });
    const audio = Array.isArray(out.audios) && typeof out.audios[0] === 'string' ? out.audios[0] : null;
    if (!audio) throw new SarvamError('sarvam_failed', 502);
    return audio;
  }

  return { transcribe, makeLesson, translateLesson, speak };
}

// The model sometimes wraps JSON in a code fence or adds a sentence.
function parseJson(content) {
  if (typeof content !== 'string') return null;
  const start = content.indexOf('{');
  const end = content.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  try { return JSON.parse(content.slice(start, end + 1)); } catch { return null; }
}

module.exports = { createSarvam, SarvamError, parseJson, LANGUAGE_NAMES };
