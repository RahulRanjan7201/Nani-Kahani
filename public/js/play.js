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

// Stars that fly out of `from` and fade away.
export function sparkle(from, count = 10) {
  if (!from?.isConnected || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const r = from.getBoundingClientRect();
  const sky = el('div', { class: 'sparkles', 'aria-hidden': 'true' });
  for (let i = 0; i < count; i++) {
    const s = el('span', { class: `sparkle sparkle-${i % 3}` }, icon('star'));
    s.style.left = `${r.left + r.width / 2 - 12}px`;
    s.style.top = `${r.top + r.height / 2 - 12}px`;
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
