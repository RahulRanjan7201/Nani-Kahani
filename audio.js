'use strict';
// Audio arrives as a list of short pieces (the recorder starts a new piece
// every ~25 s, because Sarvam speech-to-text takes clips under 30 s).

const AUDIO_TYPES = ['audio/webm', 'audio/ogg', 'audio/mp4', 'audio/mpeg', 'audio/wav', 'audio/aac'];
const MAX_RECORDING_BYTES = 3 * 1024 * 1024;
const MAX_PIECES = 12; // as many as the longest story has pages
const BASE64 = /^[A-Za-z0-9+/]+={0,2}$/;

function baseType(mime) {
  if (typeof mime !== 'string') return null;
  const t = mime.split(';')[0].trim().toLowerCase();
  if (t === 'audio/x-wav' || t === 'audio/wave') return 'audio/wav';
  if (t === 'audio/x-m4a' || t === 'audio/m4a') return 'audio/mp4';
  if (t === 'audio/mp3') return 'audio/mpeg';
  return AUDIO_TYPES.includes(t) ? t : null;
}

// Check the first bytes so a file only passes if it really is that type.
function looksLike(type, b) {
  if (b.length < 12) return false;
  switch (type) {
    case 'audio/webm': return b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3;
    case 'audio/ogg': return b.toString('latin1', 0, 4) === 'OggS';
    case 'audio/mp4': return b.toString('latin1', 4, 8) === 'ftyp';
    case 'audio/wav': return b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WAVE';
    case 'audio/mpeg': return b.toString('latin1', 0, 3) === 'ID3' || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0);
    case 'audio/aac': return b[0] === 0xff && (b[1] & 0xf6) === 0xf0;
    default: return false;
  }
}

// Returns { pieces: [{ mime, buf }] } or { error: 'bad_audio' | 'audio_too_big' }.
function cleanAudio(input, maxBytes = MAX_RECORDING_BYTES) {
  if (!Array.isArray(input) || input.length === 0 || input.length > MAX_PIECES) return { error: 'bad_audio' };
  const pieces = [];
  let total = 0;
  for (const piece of input) {
    if (piece === null || typeof piece !== 'object' || Array.isArray(piece)) return { error: 'bad_audio' };
    const mime = baseType(piece.mime);
    if (!mime || typeof piece.data !== 'string' || !BASE64.test(piece.data)) return { error: 'bad_audio' };
    // Check the size before decoding.
    total += Math.floor(piece.data.length * 3 / 4);
    if (total > maxBytes) return { error: 'audio_too_big' };
    const buf = Buffer.from(piece.data, 'base64');
    if (!looksLike(mime, buf)) return { error: 'bad_audio' };
    pieces.push({ mime, buf });
  }
  return { pieces };
}

// One photo of a letter, as { mime, data }. The browser makes it smaller first.
const MAX_PHOTO_BYTES = 3 * 1024 * 1024;
function cleanPhoto(input) {
  if (input === null || typeof input !== 'object' || Array.isArray(input)) return { error: 'bad_photo' };
  const { mime, data } = input;
  if (!['image/jpeg', 'image/png'].includes(mime) || typeof data !== 'string' || !BASE64.test(data)) return { error: 'bad_photo' };
  if (Math.floor(data.length * 3 / 4) > MAX_PHOTO_BYTES) return { error: 'photo_too_big' };
  const buf = Buffer.from(data, 'base64');
  const starts = mime === 'image/jpeg' ? [0xff, 0xd8, 0xff] : [0x89, 0x50, 0x4e, 0x47];
  if (!starts.every((x, i) => buf[i] === x)) return { error: 'bad_photo' };
  return { mime, buf };
}

module.exports = { cleanPhoto, AUDIO_TYPES, MAX_RECORDING_BYTES, MAX_PIECES, cleanAudio, baseType };
