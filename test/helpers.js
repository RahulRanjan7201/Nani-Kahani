'use strict';
// Pretend Sarvam server and small helpers. Tests never call the real API.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { createSarvam } = require('../sarvam');
const { createApp } = require('../server');
const { createSealer } = require('../guardrails');
const { cleanLesson } = require('../lesson');

const SAMPLE_LESSON = {
  title: 'नानी का आम का पेड़',
  pages: [
    { text: 'नानी के गाँव में एक बड़ा आम का पेड़ था।', picture: 'mango', play: { move: 'butterfly', air: 'petals', sound: 'bells', camera: 'float' } },
    { text: 'गर्मी में सब बच्चे उसके नीचे खेलते थे।', picture: 'tree', play: { move: 'parrot', air: '<script>', sound: 'drum', camera: 7, src: 'https://evil.example/x.js' } },
    { text: 'शाम को नानी सबको मीठे आम देती थी।', picture: 'food' },
  ],
  words: [
    { word: 'पेड़', meaning: 'tree' }, { word: 'गाँव', meaning: 'village' }, { word: 'आम', meaning: 'mango' },
    { word: 'गर्मी', meaning: 'summer' }, { word: 'शाम', meaning: 'evening' },
  ],
  questions: [
    { q: 'पेड़ किस चीज़ का था?', choices: ['आम', 'केला', 'सेब'], answer: 0 },
    { q: 'बच्चे कब खेलते थे?', choices: ['सर्दी में', 'गर्मी में', 'बारिश में'], answer: 1 },
    { q: 'नानी शाम को क्या देती थी?', choices: ['दूध', 'खिलौने', 'आम'], answer: 2 },
  ],
};

const ENGLISH = {
  title: "Nani's mango tree",
  pages: ['There was a big mango tree in the village.', 'In summer all the children played under it.', 'In the evening Nani gave everyone sweet mangoes.'],
  words: ['tree', 'village', 'mango', 'summer', 'evening'],
  questions: [['What kind of tree was it?', ['Mango', 'Banana', 'Apple']], ['When did the children play?', ['In winter', 'In summer', 'In the rain']], ['What did Nani give in the evening?', ['Milk', 'Toys', 'Mangoes']]],
};
// The pretend model answers in Hindi, or in English when asked to.
function pretendLesson(story, child, extras) {
  const en = story === 'English';
  return {
    title: en ? ENGLISH.title : SAMPLE_LESSON.title,
    pages: SAMPLE_LESSON.pages.map((p, i) => ({ ...p, text: en ? ENGLISH.pages[i] : p.text })),
    words: SAMPLE_LESSON.words.map((w, i) => ({ word: en ? ENGLISH.words[i] : w.word, meaning: child === 'English' ? ENGLISH.words[i] : w.word })),
    questions: SAMPLE_LESSON.questions.map((q, i) => ({ q: en ? ENGLISH.questions[i][0] : q.q, choices: en ? ENGLISH.questions[i][1] : q.choices, answer: q.answer })),
    ...(extras ? { ask: en ? 'Who played with you under the tree?' : 'पेड़ के नीचे आपके साथ कौन खेलता था?', idea: en ? 'A rainy day in your village' : 'गाँव में बारिश का एक दिन' } : {}),
  };
}

// What the server would sign, for tests that start from a finished story.
const SECRET = 'test-secret';
const sealer = createSealer(SECRET);
const sealFor = (story) => sealer.seal({ translation: null, ...story, lesson: cleanLesson(story.lesson) });
const passFor = (text, lang) => sealer.passes({ storyLang: lang, lesson: { pages: [{ text }], words: [] } }).pages[0];

// Half a second of real, silent sound, so browsers can play it.
function wav(ms = 500) {
  const n = 8 * ms;
  const b = Buffer.alloc(44 + n * 2);
  b.write('RIFF'); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(8000, 24); b.writeUInt32LE(16000, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  return b;
}

function webm(size = 64) {
  const b = Buffer.alloc(size, 7);
  b.writeUInt32BE(0x1a45dfa3, 0);
  return b;
}
const piece = (buf = webm(), mime = 'audio/webm;codecs=opus') => ({ mime, data: buf.toString('base64') });

function startFakeSarvam(opts = {}) {
  const calls = { stt: 0, chat: 0, judge: 0, translate: 0, tts: 0, clone: 0, letters: 0, detect: 0, photo: 0, dict: 0 };
  const last = {};
  const state = { transcript: 'नानी के गाँव में एक आम का पेड़ था', chatReply: null, verdict: '{"safe": true}', ...opts };
  const server = http.createServer((req, res) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      const ok = (body) => setTimeout(() => { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify(body)); }, state.delay || 0);
      if (req.headers['api-subscription-key'] !== 'test-key') { res.writeHead(403); return res.end('{}'); }
      // One answer per request, first to last: { status, code, after }.
      const trouble = state.trouble?.shift();
      if (trouble) { state.tried = (state.tried || 0) + 1; last.headers = req.headers; if (trouble.drop) return req.socket.destroy(); res.writeHead(trouble.status, { 'content-type': 'application/json', ...(trouble.after ? { 'retry-after': String(trouble.after) } : {}) }); return res.end(JSON.stringify({ error: { message: 'secret words', code: trouble.code } })); }
      if (state.status) { res.writeHead(state.status); return res.end('{}'); }
      if (req.url === '/speech-to-text') { calls.stt++; last.stt = Buffer.concat(chunks).toString('latin1'); return ok({ transcript: state.transcript, language_code: 'hi-IN' }); }
      if (req.url === '/v2/chat/completions') {
        const body = JSON.parse(Buffer.concat(chunks).toString());
        const reply = (content) => ok({ choices: [{ message: { content } }] });
        // A list is used one reply at a time; the last one repeats.
        const next = (key) => (Array.isArray(state[key]) ? (state[key].length > 1 ? state[key].shift() : state[key][0]) : state[key]);
        if (body.model === 'sarvam-105b') {
          calls.judge++; last.judge = body;
          const v = next('verdict');
          if (typeof v === 'number') { res.writeHead(v); return res.end('{}'); }
          return reply(v);
        }
        calls.chat++; last.chat = body;
        const r = next('chatReply');
        if (r) return reply(r);
        const system = body.messages[0].content;
        const lesson = pretendLesson(system.match(/short sentences in (\w+)/)[1], (system.match(/short meaning in (\w+)/) || [0, 'English'])[1], system.includes('"ask"'));
        if (system.includes('6 pages')) { lesson.pages = Array.from({ length: 7 }, (_, i) => lesson.pages[i % 3]); if (system.includes('only the first half')) { delete lesson.words; delete lesson.questions; } }
        if (system.includes('7 or 8 pages')) lesson.pages = Array.from({ length: 8 }, (_, i) => { const p = lesson.pages[i % 3]; return { ...p, text: Array(state.wordy || 1).fill(p.text).join(' ') }; });
        return reply('```json\n' + JSON.stringify(lesson) + '\n```');
      }
      if (req.url === '/translate') {
        calls.translate++;
        // Like the real one, this sometimes joins two lines into one.
        last.translate = JSON.parse(Buffer.concat(chunks).toString());
        const { input, target_language_code: to } = last.translate;
        state.longest = Math.max(state.longest || 0, input.length);
        return ok({ translated_text: input.split('\n').map((l, i) => `${i === 2 ? ' ' : '\n'}${l.match(/^\[\d+\]/)[0]} ${state.translated || (to === 'en-IN' ? `EN line ${i}` : `हिंदी वाक्य ${i}`)}`).join(''), source_language_code: 'hi-IN' });
      }
      if (req.url === '/transliterate') {
        calls.letters++; last.letters = JSON.parse(Buffer.concat(chunks).toString());
        return ok({ request_id: 'r', transliterated_text: state.letters || 'naani ke gaanv mein aam ka ped tha', source_language_code: last.letters.source_language_code });
      }
      if (req.url === '/text-lid') {
        calls.detect++; last.detect = JSON.parse(Buffer.concat(chunks).toString());
        const found = state.detected !== undefined ? state.detected : /\p{Script=Devanagari}/u.test(last.detect.input) ? 'hi-IN' : /\p{Script=Tamil}/u.test(last.detect.input) ? 'ta-IN' : 'en-IN';
        return ok({ request_id: 'r', language_code: found, script_code: null });
      }
      if (req.url === '/doc-ai/v1/job/parse') { calls.photo++; last.photo = Buffer.concat(chunks).toString('latin1'); state.asked = 0; return ok({ job_id: 'job-1', status: 'pending', run_id: 'run-1' }); }
      if (req.url === '/doc-ai/v1/job/job-1/status') return ok({ job_id: 'job-1', status: ++state.asked > 1 ? state.photoStatus || 'completed' : 'running' });
      if (req.url === '/doc-ai/v1/job/job-1/results') {
        const blocks = (state.page || ['मेरे गाँव में एक आम का पेड़ था।', 'हम सब उसके नीचे खेलते थे।']).map((text, i) => ({ block_id: `b${i}`, text, layout_tag: 'paragraph', reading_order: i + 1 })).reverse();
        return ok({ type: 'digitise', job_id: 'job-1', status: 'completed', documents: [{ filename: 'letter.jpg', page_count: 1, pages: [{ page_num: 1, status: 'completed', blocks }] }] });
      }
      if (req.url.startsWith('/text-to-speech/pronunciation-dictionary')) {
        calls.dict++;
        state.dicts = state.dicts || {};
        if (state.dictStatus) { res.writeHead(state.dictStatus); return res.end('{}'); }
        const id = req.url.split('/')[3];
        if (id) return ok({ pronunciations: state.dicts[id] });
        if (req.method === 'GET') return ok({ dictionary_count: Object.keys(state.dicts).length, dictionaries: Object.keys(state.dicts) });
        const sent = Buffer.concat(chunks).toString('utf8');
        state.dicts.p_5cb7faa6 = JSON.parse(sent.slice(sent.indexOf('{'), sent.lastIndexOf('}') + 1)).pronunciations;
        last.dict = sent;
        return ok({ dictionary_id: 'p_5cb7faa6' });
      }
      if (req.url === '/voices/clone') {
        calls.clone++;
        last.clone = Buffer.concat(chunks).toString('utf8');
        if (state.cloneStatus) { res.writeHead(state.cloneStatus); return res.end('{}'); }
        return ok({ request_id: 'r', audio_b64: fs.readFileSync(path.join(__dirname, '../public/audio/sample-page-3.mp3')).toString('base64') });
      }
      if (req.url === '/text-to-speech') { calls.tts++; last.tts = JSON.parse(Buffer.concat(chunks).toString()); if (last.tts.dict_id && !(state.dicts || {})[last.tts.dict_id]) { res.writeHead(404); return res.end('{}'); } return ok({ audios: [wav(state.soundMs).toString('base64')] }); }
      res.writeHead(404); res.end('{}');
    });
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => {
    const url = `http://127.0.0.1:${server.address().port}`;
    resolve({ url, calls, last, state, close: () => new Promise((r) => server.close(r)) });
  }));
}

// Start the app on a free port with the pretend Sarvam server.
async function startApp({ shares = null, now, fake, apiKey = 'test-key', budget = null, trustProxy, secret = SECRET, sarvamOptions = {} } = {}) {
  fake = fake || await startFakeSarvam();
  const sarvam = createSarvam({ apiKey, baseUrl: fake.url, budget, pollMs: 20, retryMs: 10, ...sarvamOptions });
  const server = http.createServer(createApp({ sarvam, shares, now, trustProxy, secret }));
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const api = async (method, p, body, headers = {}) => {
    const res = await fetch(base + p, {
      method,
      headers: body !== undefined ? { 'content-type': 'application/json', ...headers } : headers,
      body: body !== undefined ? (typeof body === 'string' ? body : JSON.stringify(body)) : undefined,
    });
    const text = await res.text();
    let json = null;
    try { json = JSON.parse(text); } catch { /* not JSON */ }
    return { status: res.status, json, text, headers: res.headers };
  };
  return { base, api, fake, close: async () => { await new Promise((r) => server.close(r)); await fake.close(); } };
}

module.exports = { SAMPLE_LESSON, sealFor, passFor, webm, piece, startFakeSarvam, startApp, wav };
