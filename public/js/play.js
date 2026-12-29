// Little rewards for a child: soft sounds and sparkles. The sounds are made
// here, note by note, so there is nothing to download. They only play after a
// tap, and never over a voice (app.js checks). Sparkles are left out for
// anyone whose phone asks for less movement.
import { icon } from './art.js';
import { el } from './ui.js';

// [note in Hz, start in seconds, length in seconds]
const TUNES = {
  page: [[523, 0, 0.09]],
  star: [[784, 0, 0.14], [988, 0.09, 0.14], [1319, 0.18, 0.3]],
  retry: [[392, 0, 0.14], [440, 0.12, 0.2]],
  gift: [[523, 0, 0.16], [659, 0.1, 0.16], [784, 0.2, 0.16], [1047, 0.3, 0.4]],
  finish: [[523, 0, 0.16], [659, 0.14, 0.16], [784, 0.28, 0.16], [1047, 0.42, 0.22], [784, 0.62, 0.14], [1047, 0.76, 0.5]],
};
const LOUD = { page: 0.035 };
let ctx = null;

export function chime(name) {
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    ctx ||= new AC();
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    for (const [hz, at, len] of TUNES[name]) {
      const start = ctx.currentTime + 0.02 + at;
      const note = ctx.createOscillator();
      const level = ctx.createGain();
      note.type = 'triangle';
      note.frequency.value = hz;
      level.gain.setValueAtTime(0.0001, start);
      level.gain.exponentialRampToValueAtTime(LOUD[name] || 0.09, start + 0.02);
      level.gain.exponentialRampToValueAtTime(0.0001, start + len);
      note.connect(level).connect(ctx.destination);
      note.start(start);
      note.stop(start + len + 0.02);
    }
  } catch { /* a phone without this sound still has the lesson */ }
}

// The sound of a page, about a second and a half, made here like the tunes.
// [wave, Hz at the start, Hz at the end, start, length, loudness]
const PLACES = {
  birds: [['sine', 2100, 2900, 0, 0.1, 0.05], ['sine', 2700, 2200, 0.14, 0.1, 0.05], ['sine', 2300, 3100, 0.5, 0.09, 0.05], ['sine', 2900, 2400, 0.62, 0.12, 0.05], ['sine', 2200, 2900, 1.05, 0.1, 0.04]],
  bells: [['sine', 1047, 1047, 0, 0.7, 0.07], ['sine', 1319, 1319, 0.2, 0.7, 0.06], ['sine', 1568, 1568, 0.4, 0.9, 0.06]],
  train: [['square', 440, 440, 0, 0.28, 0.018], ['square', 554, 554, 0, 0.28, 0.014], ['square', 440, 440, 0.4, 0.6, 0.018], ['square', 554, 554, 0.4, 0.6, 0.014]],
  drum: [['sine', 190, 70, 0, 0.2, 0.2], ['sine', 260, 120, 0.24, 0.12, 0.14], ['sine', 260, 120, 0.38, 0.12, 0.14], ['sine', 190, 70, 0.56, 0.2, 0.2], ['sine', 260, 120, 0.8, 0.12, 0.14], ['sine', 190, 70, 0.98, 0.3, 0.2]],
  night: [0, 0.09, 0.18, 0.6, 0.69, 0.78, 1.2, 1.29].map((at) => ['triangle', 3300, 3300, at, 0.05, 0.022]),
};
// Air and water: soft noise through a filter. [Hz at the start, middle, length, loudness]
const NOISES = { wind: [300, 900, 1.8, 0.12], water: [900, 1500, 1.5, 0.07], rain: [3200, 2600, 1.6, 0.04] };

export function placeSound(name) {
  if (!PLACES[name] && !NOISES[name]) return chime('star');
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    ctx ||= new AC();
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    hush();
    const now = ctx.currentTime + 0.02;
    place = ctx.createGain();
    place.connect(ctx.destination);
    for (const [wave, from, to, at, len, loud] of PLACES[name] || []) {
      const note = ctx.createOscillator();
      const level = ctx.createGain();
      note.type = wave;
      note.frequency.setValueAtTime(from, now + at);
      note.frequency.exponentialRampToValueAtTime(to, now + at + len);
      level.gain.setValueAtTime(0.0001, now + at);
      level.gain.exponentialRampToValueAtTime(loud, now + at + 0.015);
      level.gain.exponentialRampToValueAtTime(0.0001, now + at + len);
      note.connect(level).connect(place);
      note.start(now + at);
      note.stop(now + at + len + 0.02);
    }
    if (!NOISES[name]) return;
    const [from, mid, len, loud] = NOISES[name];
    const hiss = ctx.createBufferSource();
    hiss.buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * len), ctx.sampleRate);
    const data = hiss.buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const filter = ctx.createBiquadFilter();
    const level = ctx.createGain();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(from, now);
    filter.frequency.linearRampToValueAtTime(mid, now + len / 2);
    filter.frequency.linearRampToValueAtTime(from, now + len);
    level.gain.setValueAtTime(0.0001, now);
    level.gain.linearRampToValueAtTime(loud, now + len / 3);
    level.gain.linearRampToValueAtTime(0.0001, now + len);
    hiss.connect(filter).connect(level).connect(place);
    hiss.start(now);
  } catch { /* a phone without this sound still has the lesson */ }
}

// Quiet at once: a voice is about to speak, or the page was turned.
let place = null;
export function hush() { place?.disconnect(); place = null; }

// Paper petals that fall over the whole screen when a story is finished.
export function confetti(count = 26) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const sky = el('div', { class: 'sparkles', 'aria-hidden': 'true' });
  for (let i = 0; i < count; i++) {
    const bit = el('span', { class: `confetti confetti-${i % 4}` });
    bit.style.left = `${((i * 37) % 100)}%`;
    sky.append(bit);
    const side = (i % 2 ? 1 : -1) * (20 + (i % 5) * 14);
    bit.animate([
      { transform: 'translate(0, -30px) rotate(0)', opacity: 1 },
      { transform: `translate(${side}px, 55vh) rotate(${side * 5}deg)`, opacity: 1, offset: 0.6 },
      { transform: `translate(0, 104vh) rotate(${side * 9}deg)`, opacity: 0.4 },
    ], { duration: 2400 + (i % 6) * 220, delay: (i % 8) * 90, easing: 'ease-in', fill: 'both' });
  }
  document.body.append(sky);
  setTimeout(() => sky.remove(), 4400);
}

// Stars that fly out of `from`, or from under the finger, and fade away.
export function sparkle(from, count = 10, point = null) {
  if (!from?.isConnected || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const r = from.getBoundingClientRect();
  const sky = el('div', { class: 'sparkles', 'aria-hidden': 'true' });
  for (let i = 0; i < count; i++) {
    const s = el('span', { class: `sparkle sparkle-${i % 3}` }, icon('star'));
    s.style.left = `${(point ? point.x : r.left + r.width / 2) - 12}px`;
    s.style.top = `${(point ? point.y : r.top + r.height / 2) - 12}px`;
    sky.append(s);
    const turn = (i / count) * 2 * Math.PI;
    const far = Math.min(r.width / 2, 130) + 30 + (i % 3) * 16;
    s.animate([
      { transform: 'scale(.3)', opacity: 0 },
      { transform: `translate(${Math.cos(turn) * far * 0.7}px, ${Math.sin(turn) * far * 0.7}px) scale(1.1) rotate(70deg)`, opacity: 1, offset: 0.45 },
      { transform: `translate(${Math.cos(turn) * far}px, ${Math.sin(turn) * far + 24}px) scale(.4) rotate(160deg)`, opacity: 0 },
    ], { duration: 900 + (i % 3) * 120, easing: 'ease-out', fill: 'both' });
  }
  document.body.append(sky);
  setTimeout(() => sky.remove(), 1250);
}
