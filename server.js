'use strict';
const http = require('node:http');
const net = require('node:net');
const fs = require('node:fs');
const path = require('node:path');
const { createSarvam, SarvamError } = require('./sarvam');
const { cleanText, cleanLesson, LANGUAGES, ELDERS, isPlainObject } = require('./lesson');
const { cleanAudio, MAX_RECORDING_BYTES } = require('./audio');
const { createBudget, limitsFromEnv } = require('./budget');

const PUBLIC = path.join(__dirname, 'public');
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8',
  '.png': 'image/png', '.wav': 'audio/wav', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json',
};

// Request limits, shared by every API route.
const BODY_LIMITS = { audio: Math.ceil(MAX_RECORDING_BYTES * 4 / 3) + 64 * 1024, small: 64 * 1024 };
const RATE = { windowMs: 10 * 60 * 1000, sarvam: 40, other: 120 };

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
  return function allow(key, max) {
    const t = now();
    const list = (hits.get(key) || []).filter((x) => t - x < RATE.windowMs);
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
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); } catch { reject(new HttpError(400, 'bad_request')); }
    });
    req.on('error', () => reject(new HttpError(400, 'bad_request')));
  });
}

function send(res, status, body, extra = {}) {
  const data = JSON.stringify(body);
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...SECURITY_HEADERS, ...extra });
  res.end(data);
}

function createApp({ sarvam, shares = null, now = () => Date.now(), trustProxy = false } = {}) {
  const allow = createRateLimiter(now);
  const speakCache = new Map();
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

  route('GET', /^\/api\/config$/, async () => ({ sharing: Boolean(shares && shares.enabled) }));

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
    const out = await sarvam.transcribe(audio.pieces);
    if (!out.transcript) throw new HttpError(422, 'no_speech');
    return { transcript: [...out.transcript].slice(0, 4000).join(''), language: out.language };
  });

  // Step 2: "Making pictures and questions".
  route('POST', /^\/api\/lesson$/, async (req) => {
    limit(req, 'sarvam');
    const body = await readJson(req, BODY_LIMITS.small);
    if (!isPlainObject(body)) throw new HttpError(400, 'bad_request');
    const transcript = cleanText(body.transcript, 4000);
    const elder = ELDERS.includes(body.elder) ? body.elder : null;
    const childLang = LANGUAGES.includes(body.childLang) ? body.childLang : null;
    const storyLang = LANGUAGES.includes(body.storyLang) ? body.storyLang : 'hi-IN';
    if (!transcript || !elder || !childLang) throw new HttpError(400, 'bad_request');
    const lesson = await sarvam.makeLesson({ transcript, storyLang, childLang, elder });
    let translation = null;
    try { translation = await sarvam.translateLesson(lesson, storyLang, childLang); } catch { translation = null; }
    return { lesson, translation, storyLang, childLang };
  });

  // The other way to make a lesson: the app writes the story from a topic.
  route('POST', /^\/api\/write-story$/, async (req) => {
    limit(req, 'sarvam');
    const body = await readJson(req, BODY_LIMITS.small);
    if (!isPlainObject(body)) throw new HttpError(400, 'bad_request');
    const topic = cleanText(body.topic, 80);
    const elder = ELDERS.includes(body.elder) ? body.elder : null;
    const childLang = LANGUAGES.includes(body.childLang) ? body.childLang : null;
    const storyLang = LANGUAGES.includes(body.storyLang) ? body.storyLang : null;
    if (!topic || !elder || !childLang || !storyLang) throw new HttpError(400, 'bad_request');
    const lesson = await sarvam.writeStory({ topic, storyLang, childLang, elder });
    let translation = null;
    try { translation = await sarvam.translateLesson(lesson, storyLang, childLang); } catch { translation = null; }
    return { lesson, translation, storyLang, childLang };
  });

  // Read a word or a page aloud, in the voice picked for the elder.
  // Cached so the same text costs one call.
  route('POST', /^\/api\/speak$/, async (req) => {
    const body = await readJson(req, BODY_LIMITS.small);
    if (!isPlainObject(body)) throw new HttpError(400, 'bad_request');
    const text = cleanText(body.text, 300);
    const lang = LANGUAGES.includes(body.lang) ? body.lang : null;
    const elder = body.elder === undefined ? null : ELDERS.includes(body.elder) ? body.elder : false;
    if (!text || !lang || elder === false) throw new HttpError(400, 'bad_request');
    const key = `${lang}|${elder || ''}|${text}`;
    if (speakCache.has(key)) return { audio: speakCache.get(key) };
    limit(req, 'sarvam');
    const audio = await sarvam.speak(text, lang, elder);
    speakCache.set(key, audio);
    if (speakCache.size > 300) speakCache.delete(speakCache.keys().next().value);
    return { audio };
  });

  if (shares && shares.enabled) {
    require('./share-routes').addShareRoutes({ route, shares, readJson, limit, now, HttpError, BODY_LIMITS });
  } else {
    const off = async (req) => { req.resume(); throw new HttpError(503, 'sharing_off'); };
    for (const m of ['GET', 'POST', 'DELETE']) route(m, /^\/api\/share(\/.*)?$/, off, { 'cache-control': 'no-store', 'x-robots-tag': 'noindex, nofollow' });
  }

  function serveStatic(req, res, pathname) {
    if (pathname === '/' || pathname === '/sample' || /^\/s\/[^/]*$/.test(pathname)) {
      const headers = { 'content-type': TYPES['.html'], 'cache-control': 'no-cache', ...SECURITY_HEADERS };
      // Shared story pages: keep them out of search engines and caches.
      if (pathname.startsWith('/s/')) Object.assign(headers, { 'cache-control': 'no-store', 'x-robots-tag': 'noindex, nofollow' });
      res.writeHead(200, headers);
      return res.end(req.method === 'HEAD' ? undefined : indexHtml());
    }
    let file;
    try { file = path.join(PUBLIC, path.normalize(decodeURIComponent(pathname))); } catch { file = ''; }
    if (!file.startsWith(PUBLIC + path.sep) || !TYPES[path.extname(file)]) return notFound(res);
    fs.stat(file, (err, st) => {
      if (err || !st.isFile()) return notFound(res);
      const cache = file.includes(`${path.sep}fonts${path.sep}`) ? 'public, max-age=31536000, immutable' : 'no-cache';
      res.writeHead(200, { 'content-type': TYPES[path.extname(file)], 'content-length': st.size, 'cache-control': cache, ...SECURITY_HEADERS });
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
  const handler = createApp({ sarvam, shares, trustProxy: process.env.TRUST_PROXY === '1' });
  const port = Number(process.env.PORT) || 3000;
  http.createServer(handler).listen(port, '0.0.0.0', () => {
    console.log(`Nani-Kahani is running on http://localhost:${port}`);
    if (!process.env.SARVAM_API_KEY) console.log('SARVAM_API_KEY is not set: making lessons will not work.');
    console.log(shares && shares.enabled ? 'Sharing is on.' : 'Sharing is off (MONGODB_URI is not set).');
  });
}

if (require.main === module) main();

module.exports = { createApp, HttpError, BODY_LIMITS, RATE };
