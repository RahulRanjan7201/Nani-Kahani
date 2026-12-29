'use strict';
// Private share link between a grandparent's phone and a child's phone.
const crypto = require('node:crypto');
const { cleanLesson, cleanTranslation, cleanVoice, cleanNickname, LANGUAGES, ELDERS, isPlainObject } = require('./lesson');
const { cleanAudio } = require('./audio');
const { SPEAKERS } = require('./voices');
const { StoreError } = require('./db');

const SHARE_DAYS = 7;
const ID_RE = /^[A-Za-z0-9_-]{22}$/; // 128 random bits
const KEY_RE = /^[A-Za-z0-9_-]{43}$/; // 256 random bits
const PRIVATE = { 'cache-control': 'no-store', 'x-robots-tag': 'noindex, nofollow' };

const hashKey = (key) => crypto.createHash('sha256').update(key).digest('hex');

function sameHash(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  return crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
}

function addShareRoutes({ route, shares, sealer, readJson, limit, now, HttpError, BODY_LIMITS }) {
  const store = async (fn) => {
    try { return await fn(); } catch (err) {
      if (err instanceof StoreError) throw new HttpError(503, 'share_unavailable');
      throw err;
    }
  };

  function idFrom(match) {
    if (!ID_RE.test(match[1])) throw new HttpError(404, 'not_found');
    return match[1];
  }

  // A live share, or 404 for wrong, expired or deleted links (all look the same).
  async function live(id) {
    const doc = await store(() => shares.find(id));
    if (!doc || !(doc.expiresAt instanceof Date) || doc.expiresAt.getTime() <= now()) throw new HttpError(404, 'not_found');
    return doc;
  }

  function ownerOf(req, doc) {
    const key = req.headers['x-owner-key'];
    if (typeof key !== 'string' || !KEY_RE.test(key) || !sameHash(hashKey(key), doc.ownerHash)) throw new HttpError(403, 'wrong_key');
    return hashKey(key);
  }

  route('POST', /^\/api\/share$/, async (req) => {
    limit(req, 'other');
    const body = await readJson(req, BODY_LIMITS.audio);
    if (!isPlainObject(body)) throw new HttpError(400, 'bad_request');
    const lesson = cleanLesson(body.lesson);
    if (!lesson) throw new HttpError(400, 'bad_lesson');
    const translation = cleanTranslation(body.translation, lesson);
    if (translation === undefined) throw new HttpError(400, 'bad_lesson');
    const storyLang = LANGUAGES.includes(body.storyLang) ? body.storyLang : null;
    const childLang = LANGUAGES.includes(body.childLang) ? body.childLang : null;
    const voice = cleanVoice(body.voice, lesson);
    if (voice === undefined || Boolean(voice) !== (storyLang === 'mai-IN')) throw new HttpError(400, 'bad_lesson');
    const elder = ELDERS.includes(body.elder) ? body.elder : null;
    const nickname = cleanNickname(body.nickname);
    if (!storyLang || !childLang || !elder || nickname === null) throw new HttpError(400, 'bad_request');
    // A story the app wrote has no recording; every other story needs one.
    if (body.written !== undefined && typeof body.written !== 'boolean') throw new HttpError(400, 'bad_request');
    const written = body.written === true;
    // The adult can turn "Make a story" off for the child who opens this link.
    if (body.makeStory !== undefined && typeof body.makeStory !== 'boolean') throw new HttpError(400, 'bad_request');
    const makeStory = body.makeStory !== false;
    if (body.ready !== undefined && typeof body.ready !== 'boolean') throw new HttpError(400, 'bad_request');
    const ready = body.ready === true;
    if (body.letter !== undefined && typeof body.letter !== 'boolean') throw new HttpError(400, 'bad_request');
    const letter = body.letter === true;
    if (body.told !== undefined && typeof body.told !== 'boolean') throw new HttpError(400, 'bad_request');
    const told = body.told === true;
    // The computer voice the adult picked, or none to choose by language.
    const speaker = body.speaker === undefined ? null : SPEAKERS.includes(body.speaker) ? body.speaker : false;
    if (speaker === false) throw new HttpError(400, 'bad_request');
    // Only stories this server made and checked, unchanged, can be sent.
    if (!sealer.checkSeal(body.seal, { lesson, translation, storyLang, childLang, written, ready, voice, letter, told })) throw new HttpError(403, 'not_approved');
    let audio = { pieces: [] };
    if (written) {
      if (body.recording !== undefined && !(Array.isArray(body.recording) && body.recording.length === 0)) throw new HttpError(400, 'bad_audio');
    } else {
      audio = cleanAudio(body.recording);
      if (audio.error) throw new HttpError(audio.error === 'audio_too_big' ? 413 : 400, audio.error);
    }

    // An app-written story read in a copy of the grandparent's voice: only sound
    // this server made, for exactly these pages.
    let copy = null;
    if (body.copy !== undefined) {
      if (!written || !isPlainObject(body.copy)) throw new HttpError(400, 'bad_audio');
      const made = cleanAudio(body.copy.pages);
      if (made.error) throw new HttpError(made.error === 'audio_too_big' ? 413 : 400, made.error);
      const texts = voice ? voice.pages : lesson.pages.map((p) => p.text);
      if (!sealer.checkCopy(body.copy.seal, texts, voice ? 'hi-IN' : storyLang, made.pieces.map((p) => p.buf))) throw new HttpError(403, 'not_approved');
      copy = made.pieces;
    }

    const id = crypto.randomBytes(16).toString('base64url');
    const ownerKey = crypto.randomBytes(32).toString('base64url');
    const createdAt = new Date(now());
    const expiresAt = new Date(createdAt.getTime() + SHARE_DAYS * 24 * 60 * 60 * 1000);
    await store(() => shares.insert({
      _id: id, ownerHash: hashKey(ownerKey), createdAt, expiresAt,
      lesson, translation, voice, storyLang, childLang, elder, nickname, written, ready, letter, told, makeStory, copy, speaker,
      recording: audio.pieces.map((p) => ({ mime: p.mime, buf: p.buf })),
      result: null,
    }));
    return { __status: 201, id, ownerKey, expiresAt: expiresAt.toISOString() };
  }, PRIVATE);

  // The child's phone opens the story. This only reads; it never makes a lesson.
  route('GET', /^\/api\/share\/([^/]+)$/, async (req, match) => {
    limit(req, 'other');
    const doc = await live(idFrom(match));
    return {
      copy: (doc.copy || []).map((p) => ({ mime: p.mime, data: Buffer.from(p.buf).toString('base64') })),
      lesson: doc.lesson, translation: doc.translation, voice: doc.voice || null, storyLang: doc.storyLang, childLang: doc.childLang,
      elder: doc.elder, nickname: doc.nickname, written: doc.written === true, ready: doc.ready === true, letter: doc.letter === true, told: doc.told === true, speaker: doc.speaker || null, passes: sealer.passes(doc), makeStory: doc.makeStory !== false, expiresAt: doc.expiresAt.toISOString(),
      recording: (doc.recording || []).map((p) => ({ mime: p.mime, data: Buffer.from(p.buf).toString('base64') })),
    };
  }, PRIVATE);

  // "Tell Nani": only counts and the time. Never the child's voice or words.
  route('POST', /^\/api\/share\/([^/]+)\/result$/, async (req, match) => {
    limit(req, 'other');
    const id = idFrom(match);
    const body = await readJson(req, BODY_LIMITS.small);
    if (!isPlainObject(body)) throw new HttpError(400, 'bad_request');
    const doc = await live(id);
    const { heard, right, total } = body;
    const int = (n, max) => Number.isInteger(n) && n >= 0 && n <= max;
    if (!int(total, doc.lesson.questions.length) || total < 1 || !int(right, total) || !int(heard, doc.lesson.words.length)) {
      throw new HttpError(400, 'bad_request');
    }
    const result = { heard, right, total, finishedAt: new Date(now()).toISOString() };
    const saved = await store(() => shares.setResult(id, result, now()));
    if (!saved) throw new HttpError(404, 'not_found');
    return { ok: true };
  }, PRIVATE);

  route('GET', /^\/api\/share\/([^/]+)\/result$/, async (req, match) => {
    limit(req, 'other');
    const doc = await live(idFrom(match));
    ownerOf(req, doc);
    return { result: doc.result || null, expiresAt: doc.expiresAt.toISOString() };
  }, PRIVATE);

  // "Stop sharing", and also used when a story is deleted.
  route('DELETE', /^\/api\/share\/([^/]+)$/, async (req, match) => {
    limit(req, 'other');
    const id = idFrom(match);
    const doc = await store(() => shares.find(id));
    if (!doc) throw new HttpError(404, 'not_found');
    const ownerHash = ownerOf(req, doc);
    const gone = await store(() => shares.remove(id, ownerHash));
    if (!gone) throw new HttpError(404, 'not_found');
    return { ok: true };
  }, PRIVATE);

  return { live: (id) => live(idFrom([null, id])) };
}

module.exports = { addShareRoutes, hashKey, SHARE_DAYS };
