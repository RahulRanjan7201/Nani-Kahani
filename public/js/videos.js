// Story videos: our own animated stories, one per screen. A swipe or Next goes
// to the next one, like the short videos children know. But the list is short
// and ends, nothing goes on to another story by itself, and there are no
// adverts, likes, comments, counters or outside videos.
import { picture } from './art.js';
import { createStage } from './stage.js';
import { silence } from './voice.js';
import { placeSound, sparkle, confetti } from './play.js';
import { el, button, reducedMotion } from './ui.js';
import { icon } from './art.js';
import { t, tag } from './i18n.js';

const SILENT_MS = (text) => Math.max(3600, [...text].length * 95); // time to read along
const REST_MS = 550; // between two pages

// `sound(video, i)` gives the voice of a page, or null. `claim(handle)` stops
// any other sound and lets the app stop this one.
export function showReel(root, videos, { sound, claim, label, ending, changed = () => {} }) {
  const audio = new Audio();
  const voices = new Map();
  let url = null;
  let begun = false; // nothing plays before the first tap on Play
  let now = 0; // the video on the screen
  let run = 0;
  let frame = 0;
  let playing = false;
  let page = null; // { i, ms, long, spoken, waiting }
  const handle = { kind: 'video', stop: () => pause() };

  const reel = el('div', { class: 'reel', tabindex: '-1' });
  const clips = videos.map((v, n) => {
    const show = el('div', { class: 'clip-pic' });
    const bars = el('div', { class: 'clip-bars', 'aria-hidden': 'true' }, v.pages.map(() => el('span', {}, el('span', {}))));
    const words = el('p', { class: 'clip-text', lang: tag(v.lang) });
    const under = el('p', { class: 'trans-text' , lang: tag(v.underLang) });
    const node = el('section', { class: 'clip', 'aria-label': v.title }, bars, show, el('div', { class: 'clip-words' }, words, under), label(v));
    const clip = { node, show, bars, words, under, at: 0, done: false, stage: null, v, n };
    cover(clip);
    return clip;
  });
  const last = el('section', { class: 'clip clip-end' }, ending());
  reel.append(...clips.map((c) => c.node), last);

  const back = button(t('lesson.back'), { kind: 'soft', iconName: 'back', cls: 'nav-back', onclick: () => to(now - 1) });
  const play = button(t('listen.play'), { kind: 'main', iconName: 'play', cls: 'btn-video', onclick: () => (playing ? pause() : start()) });
  const next = button(t('lesson.next'), { kind: 'soft', iconName: 'next', cls: 'nav-next', onclick: () => to(now + 1) });
  root.append(el('h1', { class: 'sr-only', text: t('video.open') }), reel, el('div', { class: 'lesson-nav reel-nav' }, back, play, next));

  // Before it starts: its picture and its name.
  function cover(c) {
    c.at = 0;
    c.stage = null;
    c.show.replaceChildren(picture(c.v.cover || c.v.pages[0].picture), el('span', { class: 'clip-play', 'aria-hidden': 'true' }, icon('play')));
    c.words.textContent = c.v.title;
    c.words.classList.add('clip-title');
    c.under.textContent = c.v.under || '';
    [...c.bars.children].forEach((b) => { b.firstChild.style.width = '0'; });
  }
  reel.addEventListener('click', (e) => { if (!playing && e.target.closest('.clip-pic') && !e.target.closest('.stage')) start(); });

  function draw(c, i) {
    const p = c.v.pages[i];
    c.at = i;
    c.stage = createStage(p.picture, p.play, { label: t('play.tap'), speaking: () => playing && clips[now] === c, onTap: ({ sound: s }, point) => { if (!playing) placeSound(s); sparkle(c.stage.node, 12, point); } });
    c.stage.node.classList.add('clip-in');
    c.show.replaceChildren(c.stage.node);
    c.words.classList.remove('clip-title');
    // Word by word, so a child can follow the voice with their eyes.
    c.words.replaceChildren(...p.text.split(' ').flatMap((w, k) => [k ? ' ' : '', el('span', { text: w })]).filter(Boolean));
    c.under.textContent = p.under && p.under !== p.text ? p.under : '';
    [...c.bars.children].forEach((b, k) => { b.firstChild.style.width = k < i ? '100%' : '0'; });
  }

  function paint() {
    const c = clips[now];
    back.disabled = now === 0;
    next.disabled = now >= clips.length;
    play.disabled = !c;
    play.querySelector('.btn-label').textContent = t(playing ? 'listen.pause' : c?.done ? 'finish.again' : 'listen.play');
    play.replaceChild(icon(playing ? 'pause' : 'play'), play.querySelector('.icon'));
    clips.forEach((x) => x.stage?.paint());
    changed(playing);
  }

  function voice(c, i) {
    const key = `${c.n}-${i}`;
    if (!voices.has(key)) voices.set(key, Promise.resolve().then(() => sound(c.v, i)).catch(() => { voices.delete(key); return null; }));
    return voices.get(key);
  }

  function start() {
    const c = clips[now];
    if (!c) return;
    if (!begun) { begun = true; audio.src = URL.createObjectURL(silence()); audio.play().catch(() => {}); } // iPhones allow this element from now on
    claim(handle);
    playing = true;
    if (page && page.c === c && !c.done) { // go on after a pause
      if (page.spoken) audio.play().catch(() => pause());
      loop(performance.now());
      return paint();
    }
    c.done = false;
    show(c, 0);
  }

  async function show(c, i) {
    const mine = ++run;
    draw(c, i);
    page = { c, i, ms: 0, long: SILENT_MS(c.v.pages[i].text), spoken: false, waiting: true };
    const here = page;
    paint();
    const blob = await voice(c, i);
    if (mine !== run) return;
    here.waiting = false;
    if (blob) {
      if (url) URL.revokeObjectURL(url);
      url = URL.createObjectURL(blob);
      audio.src = url;
      here.spoken = true;
      if (playing) audio.play().catch((err) => { if (err.name !== 'AbortError' && mine === run) pause(); });
    }
    if (playing) loop(performance.now());
    // Only the next page of this video, and only while it is being watched.
    if (playing && i + 1 < c.v.pages.length) voice(c, i + 1);
  }

  function loop(before) {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame((time) => {
      const here = page;
      if (!playing || !here || here.waiting) return;
      here.ms += Math.max(0, Math.min(time - before, 250));
      const part = here.spoken ? (audio.ended ? 1 : audio.duration > 0 ? audio.currentTime / audio.duration : 0) : here.ms / here.long;
      follow(here, Math.min(1, part));
      if (part >= 1) here.rested = (here.rested || 0) + (time - before);
      if (here.rested > REST_MS) return onward(here);
      loop(time);
    });
  }

  function follow({ c, i }, part) {
    c.bars.children[i].firstChild.style.width = `${part * 100}%`;
    const spans = [...c.words.children];
    const total = spans.reduce((n, s) => n + s.textContent.length + 1, 0);
    let sum = 0;
    for (const s of spans) { s.classList.toggle('said', part > 0 && sum / total <= part); sum += s.textContent.length + 1; }
  }

  function onward({ c, i }) {
    if (i + 1 < c.v.pages.length) return show(c, i + 1);
    // The end of this story. The next one waits for the child.
    playing = false;
    c.done = true;
    page = null;
    confetti(18);
    paint();
  }

  function pause() {
    if (!playing) return;
    playing = false;
    cancelAnimationFrame(frame);
    audio.pause();
    paint();
  }

  // A swipe: the old video stops and starts over later. The new one plays if
  // the child has already pressed Play once.
  function arrive(n) {
    if (n === now) return;
    const old = clips[now];
    run += 1;
    pause();
    page = null;
    if (old) { old.done = false; cover(old); }
    now = n;
    paint();
    if (begun && clips[n]) start();
  }
  function to(n) {
    reel.children[Math.max(0, Math.min(n, clips.length))].scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' });
  }
  const watcher = new IntersectionObserver((list) => {
    for (const e of list) if (e.isIntersecting) arrive([...reel.children].indexOf(e.target));
  }, { root: reel, threshold: 0.7 });
  [...reel.children].forEach((c) => watcher.observe(c));
  const hidden = () => { if (!reel.isConnected) return document.removeEventListener('visibilitychange', hidden); if (document.hidden) pause(); };
  document.addEventListener('visibilitychange', hidden);
  paint();
}
