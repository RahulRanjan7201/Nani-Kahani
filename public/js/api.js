// Talking to our own server. Errors come back as short codes the screens
// turn into friendly words.

export class ApiError extends Error {
  constructor(code, status = 0) { super(code); this.code = code; this.status = status; }
}

// The server can need a few tries at Sarvam, so this is long. It only makes
// sure that nobody waits for ever.
const LONGEST_MS = 200 * 1000;

async function request(method, path, body, headers = {}) {
  if (!navigator.onLine) throw new ApiError('offline');
  let res;
  try {
    res = await fetch(path, {
      method,
      headers: body !== undefined ? { 'content-type': 'application/json', ...headers } : headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      cache: 'no-store',
      credentials: 'same-origin',
      signal: AbortSignal.timeout?.(LONGEST_MS), // not on very old phones
    });
  } catch {
    throw new ApiError(navigator.onLine ? 'failed' : 'offline');
  }
  let json = null;
  try { json = await res.json(); } catch { /* empty body */ }
  if (!res.ok) throw new ApiError((json && json.error) || 'failed', res.status);
  return json;
}

export async function blobToBase64(blob) {
  const buf = new Uint8Array(await blob.arrayBuffer());
  let s = '';
  for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
  return btoa(s);
}
export function base64ToBlob(data, mime) {
  const bin = atob(data);
  const buf = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
  return new Blob([buf], { type: mime });
}
const pieces = (recording) => Promise.all(recording.map(async (p) => ({ mime: p.mime, data: await blobToBase64(p.blob) })));

export const visit = (first) => request('POST', '/api/visit', { first });
export const getConfig = () => request('GET', '/api/config');
export async function transcribe(recording, purpose = 'story', more = {}) {
  return request('POST', '/api/transcribe', { audio: await pieces(recording), purpose, ...more });
}
export const makeLesson = (body) => request('POST', '/api/lesson', body);
export const childStory = (body) => request('POST', '/api/child-story', body);
export const writeStory = (body) => request('POST', '/api/write-story', body);
export const whichLanguage = (text) => request('POST', '/api/which-language', { text });
export const readLetter = async (photo, lang) => request('POST', '/api/letter', { photo: { mime: photo.type, data: await blobToBase64(photo) }, lang, agree: true });
export const inLetters = (text, lang, pass) => request('POST', '/api/letters', { text, lang, pass });
// `pass` came with the story: the server reads aloud only text it approved.
// `how`: { speaker, mood }, the voice somebody picked and the feeling of a page.
export const speak = (text, lang, elder, pass, how = {}) => request('POST', '/api/speak', { text, lang, elder: elder || undefined, pass, speaker: how.speaker || undefined, mood: how.mood });
export const tryVoice = (lang, elder, speaker) => request('POST', '/api/try-voice', { lang, elder, speaker: speaker || undefined });

export const checkVoice = async (blob, lang) => request('POST', '/api/voice-check', { sample: await pieces([{ mime: 'audio/wav', blob }]), lang, consent: true });
export async function tryCopy(voice, lang) {
  const out = await request('POST', '/api/try-copy', { sample: await pieces([{ mime: 'audio/wav', blob: voice.blob }]), voicePass: voice.pass, lang });
  return { mime: out.mime, blob: base64ToBlob(out.audio, out.mime) };
}
export async function copyVoice(voice, texts, passes, lang) {
  const out = await request('POST', '/api/voice-copy', { sample: await pieces([{ mime: 'audio/wav', blob: voice.blob }]), voicePass: voice.pass, lang, pages: texts.map((text, i) => ({ text, pass: passes[i] })) });
  return { seal: out.seal, pages: out.pages.map((p) => ({ mime: p.mime, blob: base64ToBlob(p.data, p.mime) })) };
}

// A sound file that ships with the app (the sample story's words).
export async function soundFile(path) {
  const res = await fetch(path).catch(() => null);
  if (!res || !res.ok) throw new ApiError(navigator.onLine ? 'failed' : 'offline');
  return res.blob();
}

export async function createShare(story, makeStory) {
  return request('POST', '/api/share', {
    lesson: story.lesson, translation: story.translation, storyLang: story.storyLang, childLang: story.childLang,
    elder: story.elder, nickname: story.nickname, seal: story.seal, voice: story.voice || undefined, ready: story.ready === true, letter: story.letter === true, told: story.told === true, speaker: story.speaker || undefined, makeStory,
    ...(story.copy ? { copy: { pages: await pieces(story.copy.pages), seal: story.copy.seal } } : {}),
    ...(story.written ? { written: true } : { recording: await pieces(story.recording) }),
  });
}
export const openShare = (id) => request('GET', `/api/share/${encodeURIComponent(id)}`);
export const sendResult = (id, result) => request('POST', `/api/share/${encodeURIComponent(id)}/result`, result);
export const readResult = (id, ownerKey) => request('GET', `/api/share/${encodeURIComponent(id)}/result`, undefined, { 'x-owner-key': ownerKey });
export const stopShare = (id, ownerKey) => request('DELETE', `/api/share/${encodeURIComponent(id)}`, undefined, { 'x-owner-key': ownerKey });
