'use strict';
// Pretend Sarvam server and small helpers. Tests never call the real API.
const http = require('node:http');
const { createSarvam } = require('../sarvam');
const { createApp } = require('../server');

const SAMPLE_LESSON = {
  title: 'नानी का आम का पेड़',
  pages: [
    { text: 'नानी के गाँव में एक बड़ा आम का पेड़ था।', picture: 'mango' },
    { text: 'गर्मी में सब बच्चे उसके नीचे खेलते थे।', picture: 'tree' },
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

function webm(size = 64) {
  const b = Buffer.alloc(size, 7);
  b.writeUInt32BE(0x1a45dfa3, 0);
  return b;
}
const piece = (buf = webm(), mime = 'audio/webm;codecs=opus') => ({ mime, data: buf.toString('base64') });

function startFakeSarvam(opts = {}) {
  const calls = { stt: 0, chat: 0, translate: 0, tts: 0 };
  const last = {};
  const state = { transcript: 'नानी के गाँव में एक आम का पेड़ था', chatReply: '```json\n' + JSON.stringify(SAMPLE_LESSON) + '\n```', ...opts };
  const server = http.createServer((req, res) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      const ok = (body) => setTimeout(() => { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify(body)); }, state.delay || 0);
      if (req.headers['api-subscription-key'] !== 'test-key') { res.writeHead(403); return res.end('{}'); }
      if (state.status) { res.writeHead(state.status); return res.end('{}'); }
      if (req.url === '/speech-to-text') { calls.stt++; last.stt = Buffer.concat(chunks).toString('latin1'); return ok({ transcript: state.transcript, language_code: 'hi-IN' }); }
      if (req.url === '/v1/chat/completions') { calls.chat++; last.chat = JSON.parse(Buffer.concat(chunks).toString()); return ok({ choices: [{ message: { content: state.chatReply } }] }); }
      if (req.url === '/translate') {
        calls.translate++;
        const { input } = JSON.parse(Buffer.concat(chunks).toString());
        return ok({ translated_text: input.split('\n').map((l) => `EN ${l}`).join('\n'), source_language_code: 'hi-IN' });
      }
      if (req.url === '/text-to-speech') { calls.tts++; last.tts = JSON.parse(Buffer.concat(chunks).toString()); return ok({ audios: [Buffer.from('RIFF0000WAVE').toString('base64')] }); }
      res.writeHead(404); res.end('{}');
    });
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => {
    const url = `http://127.0.0.1:${server.address().port}`;
    resolve({ url, calls, last, state, close: () => new Promise((r) => server.close(r)) });
  }));
}

// Start the app on a free port with the pretend Sarvam server.
async function startApp({ shares = null, now, fake, apiKey = 'test-key', budget = null, trustProxy } = {}) {
  fake = fake || await startFakeSarvam();
  const sarvam = createSarvam({ apiKey, baseUrl: fake.url, budget });
  const server = http.createServer(createApp({ sarvam, shares, now, trustProxy }));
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

module.exports = { SAMPLE_LESSON, webm, piece, startFakeSarvam, startApp };
