// Records the story in pieces of about 25 seconds, because Sarvam
// speech-to-text takes clips under 30 seconds. Reports the real mic level.

const PIECE_MS = 25000;
const TYPES = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus', 'audio/ogg'];

export function canRecord() {
  return Boolean(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder);
}

const LOOK_MS = 200; // how often the mic level is read

export async function startRecording({ maxMs = 120000, maxBytes = 2.9 * 1024 * 1024, onLevel, onTick, onAutoStop } = {}) {
  // The meter is made before the wait for permission: an iPhone lets it run
  // only if it began with the tap itself.
  const AC = window.AudioContext || window.webkitAudioContext;
  const ctx = AC ? new AC() : null;
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
  } catch (err) {
    ctx?.close().catch(() => {});
    throw err;
  }
  const mimeType = TYPES.find((t) => MediaRecorder.isTypeSupported(t)) || '';
  const pieces = [];
  let bytes = 0;
  let recorder = null;
  let stopped = false;
  const started = performance.now();
  let finish;
  const done = new Promise((r) => { finish = r; });

  // Mic level from the real signal.
  let analyser = null;
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    analyser = ctx.createAnalyser();
    // As much sound as fits between two looks, so a short word is not missed.
    analyser.fftSize = Math.min(32768, 2 ** Math.floor(Math.log2(ctx.sampleRate * LOOK_MS / 1000)));
    ctx.createMediaStreamSource(stream).connect(analyser);
  }
  const data = analyser ? new Uint8Array(analyser.fftSize) : null;

  function level() {
    if (!analyser) return 0;
    analyser.getByteTimeDomainData(data);
    // The loudest short part of it.
    let most = 0;
    for (let from = 0; from < data.length; from += 1024) {
      const part = data.subarray(from, from + 1024);
      let sum = 0;
      for (const v of part) { const x = (v - 128) / 128; sum += x * x; }
      most = Math.max(most, sum / part.length);
    }
    return Math.min(1, Math.sqrt(most) * 4);
  }

  function nextPiece() {
    recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
    const chunks = [];
    recorder.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
    recorder.onstop = () => {
      const type = (recorder.mimeType || mimeType || 'audio/webm').split(';')[0];
      if (chunks.length) {
        const blob = new Blob(chunks, { type });
        bytes += blob.size;
        pieces.push({ mime: type, blob });
      }
      if (stopped || bytes > maxBytes) { cleanup(); finish(); } else nextPiece();
    };
    recorder.start();
  }

  const timer = setInterval(() => {
    const ms = performance.now() - started;
    onTick && onTick(ms);
    onLevel && onLevel(level());
    if (ms >= maxMs) { onAutoStop && onAutoStop(); stop(); }
  }, LOOK_MS);
  const cutter = setInterval(() => { if (!stopped && recorder && recorder.state === 'recording') recorder.stop(); }, PIECE_MS);

  function cleanup() {
    clearInterval(timer);
    clearInterval(cutter);
    stream.getTracks().forEach((t) => t.stop());
    if (ctx) ctx.close().catch(() => {});
  }

  function stop() {
    if (stopped) return done.then(() => result());
    stopped = true;
    if (recorder && recorder.state === 'recording') recorder.stop(); else { cleanup(); finish(); }
    return done.then(() => result());
  }
  const result = () => ({ pieces, ms: performance.now() - started });

  nextPiece();
  return { stop, cancel: () => { stopped = true; try { recorder.stop(); } catch { cleanup(); } } };
}

// Tells when someone has spoken and is quiet again. Feed it the mic level.
export function createEar({ quietMs = 1100, now = () => performance.now() } = {}) {
  let loudest = 0;
  let last = 0;
  let heard = 0; // one loud moment is a knock, not a word
  const ear = (level) => {
    loudest = Math.max(loudest, level);
    if (level > 0.08 && level > loudest * 0.3) { last = now(); heard += 1; }
    return heard > 1 && now() - last >= quietMs;
  };
  ear.hears = () => heard > 1;
  return ear;
}

// How long each piece is, in seconds. A recording made in the browser often
// does not say, so it is worked out from the sound itself.
export function pieceLengths(pieces) {
  return Promise.all(pieces.map(async (p) => (await new OfflineAudioContext(1, 1, 44100).decodeAudioData(await p.blob.arrayBuffer())).duration));
}

// Plays the recording pieces one after another.
// `audio` can be one element a tap has already allowed to play (iPhones).
// `onDone` runs only when the last piece was heard to its end, `onFail` when
// the last piece could not be played.
export function playPieces(pieces, { onEnd, onDone, onFail, audio = new Audio() } = {}) {
  const urls = pieces.map((p) => URL.createObjectURL(p.blob));
  let i = 0;
  let stopped = false;
  let ended = false;
  let held = false; // paused, to go on from the same place
  const end = () => { if (ended) return; ended = true; urls.forEach((u) => URL.revokeObjectURL(u)); onEnd && onEnd(); };
  audio.onended = () => { i += 1; if (!stopped && i < urls.length) { audio.src = urls[i]; audio.play().catch(end); } else { out.done = !stopped; end(); if (!stopped && onDone) onDone(); } };
  audio.onerror = () => { i += 1; if (!stopped && i < urls.length) { audio.src = urls[i]; audio.play().catch(end); } else { const late = ended; end(); if (!stopped && !late && onFail) onFail(); } };
  if (!urls.length) { end(); return { stop() {}, pause() {}, resume() {}, at: () => ({ i: 0, time: 0 }), promise: Promise.resolve(false) }; }
  audio.src = urls[0];
  const out = {
    stop() { stopped = true; audio.pause(); end(); },
    pause() { held = true; audio.pause(); },
    resume() { held = false; return audio.play().catch(end); },
    at: () => ({ i, time: audio.currentTime }),
    done: false, // heard to the end
    blocked: false, // the phone wants a tap first
  };
  out.promise = audio.play().then(() => true, (err) => {
    if (held) return true;
    out.blocked = err?.name === 'NotAllowedError';
    // Sound that cannot be played is told by `onerror`, a moment later.
    if (err?.name !== 'NotSupportedError') end();
    return false;
  });
  return out;
}
