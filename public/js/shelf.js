// The story shelf: big picture cards side by side, one at a time. It ends, and
// no story starts by itself. There are no adverts, likes or counters.
import { picture, icon } from './art.js';
import { silence } from './voice.js';
import { el, button, reducedMotion } from './ui.js';
import { t, tag } from './i18n.js';

export function showShelf(root, cards, { at, moved, failed, ending, help }) {
  const voice = new Audio(); // says the names
  const list = cards.map((c) => {
    const word = t(c.half ? 'shelf.continue' : 'listen.play');
    const play = button(word, { kind: 'main', iconName: 'play', cls: 'btn-card-play', 'aria-label': `${word}: ${c.title}`, onclick: c.open });
    let say = null;
    if (c.say) {
      say = button(t('shelf.say', { title: c.title }), { kind: 'soft', iconName: 'speaker', cls: 'btn-card-say', 'aria-label': t('shelf.say', { title: c.title }) });
      say.querySelector('.btn-label').textContent = t('shelf.name');
      say.addEventListener('click', async () => {
        say.disabled = true;
        // This tap also lets an iPhone play the name when it arrives.
        voice.src = URL.createObjectURL(silence());
        voice.play().catch(() => {});
        try { await c.say(voice); } catch (err) { failed(err); } finally { say.disabled = false; }
      });
    }
    // The picture opens it too. Play is the button for a keyboard.
    return el('li', { class: 'card' },
      el('div', { class: 'card-pic', onclick: c.open }, el('span', { class: 'card-scene' }, picture(c.cover)), c.done ? el('span', { class: 'card-done' }, icon('star'), el('span', { text: t('shelf.done') })) : null),
      el('h2', { class: 'card-title', lang: tag(c.lang), text: c.title }), c.label,
      el('div', { class: 'card-buttons' }, play, say));
  });
  list.push(el('li', { class: 'card card-end' }, el('div', { class: 'card-pic' }, el('span', { class: 'card-scene' }, picture('moonlit_roof'))),
    el('h2', { class: 'card-title', text: t('video.end') }), el('p', { class: 'hint', text: t('shelf.endHelp') }), el('div', { class: 'stack' }, ending)));
  const row = el('ul', { class: 'shelf-row', role: 'list' }, list);
  const back = button(t('lesson.back'), { kind: 'soft', iconName: 'back', cls: 'nav-back', onclick: () => glide(now - 1) });
  const next = button(t('lesson.next'), { kind: 'soft', iconName: 'next', cls: 'nav-next', onclick: () => glide(now + 1) });
  root.append(el('section', { class: 'shelf lesson' }, el('h1', { text: t('shelf.title') }), row), el('div', { class: 'lesson-nav reel-nav' }, back, help, next));

  // The picture in the middle comes alive for a moment, then rests.
  let sleep;
  const wake = (n) => {
    clearTimeout(sleep);
    list.forEach((c, k) => { c.classList.toggle('here', k === n); if (k !== n) c.querySelector('.card-scene').classList.remove('live'); });
    const scene = list[n].querySelector('.card-scene');
    scene.classList.add('stage', 'cam-closer', 'live');
    sleep = setTimeout(() => scene.classList.remove('live'), 6000);
  };

  let now = -1;
  const spot = (n) => list[n].offsetLeft - (row.clientWidth - list[n].offsetWidth) / 2;
  const paint = (n) => {
    if (n === now) return;
    now = n;
    back.disabled = n === 0;
    next.disabled = n === list.length - 1;
    wake(n);
    moved(n);
  };
  let frame = 0;
  function glide(n) {
    const to = Math.max(0, Math.min(n, list.length - 1));
    const start = row.scrollLeft;
    const way = Math.max(0, Math.min(spot(to), row.scrollWidth - row.clientWidth)) - start;
    const began = performance.now();
    cancelAnimationFrame(frame);
    paint(to);
    row.style.scrollSnapType = 'none';
    const tick = (time) => {
      const part = reducedMotion() ? 1 : Math.min(1, Math.max(0, time - began) / 240);
      row.scrollLeft = start + way * (1 - (1 - part) ** 3);
      if (part < 1) frame = requestAnimationFrame(tick); else { frame = 0; row.style.scrollSnapType = ''; }
    };
    frame = requestAnimationFrame(tick);
  }
  row.addEventListener('scroll', () => {
    if (frame) return;
    const middle = row.scrollLeft + row.clientWidth / 2;
    const gaps = list.map((c) => Math.abs(c.offsetLeft + c.offsetWidth / 2 - middle));
    paint(gaps.indexOf(Math.min(...gaps)));
  }, { passive: true });
  row.addEventListener('pointerdown', () => { cancelAnimationFrame(frame); frame = 0; row.style.scrollSnapType = ''; });
  // A card reached with the Tab key becomes the main card.
  row.addEventListener('focusin', (e) => { const n = list.indexOf(e.target.closest('.card')); if (n >= 0 && n !== now && e.target.matches(':focus-visible')) glide(n); });
  row.scrollLeft = spot(Math.min(at, list.length - 1));
  paint(Math.min(at, list.length - 1));
}
