// The walkthrough: a short tour that lights up the real buttons on a screen,
// one at a time. It runs by itself the first time on a grandparent's screen,
// can be skipped at any step, and comes back with the Help button.
import { el, button, announce } from './ui.js';
import { t } from './i18n.js';
import * as store from './store.js';

// screen: [what to light up, text key]. Parts that are not on the screen
// right now are left out, so one list fits every page of a lesson.
const TOURS = {
  home: [['.home .btn-main', 'tell'], ['.btn-sample', 'sample'], ['.next-card', 'nextStep'], ['.quilt .patch', 'quilt'], ['[data-nav="family"]', 'family'], ['#help', 'help']],
  record: [['.ideas', 'ideas'], ['.rec-btn', 'record'], ['.btn-write', 'write']],
  write: [['.idea-choices', 'pickIdea'], ['#w-own', 'ownIdea'], ['.write .btn-main', 'writeGo']],
  family: [['.elder-set', 'elder'], ['#f-name', 'name'], ['#f-lang', 'childLang'], ['.family .btn-main', 'save']],
  lesson: [['.sections', 'sections'], ['.btn-send', 'send'], ['.btn-hear', 'hear'], ['.btn-read', 'read'], ['.nav-next', 'next']],
  'child-lesson': [['.btn-whole', 'cWhole'], ['.btn-play, .btn-read, .btn-word', 'cHear'], ['.answers', 'cAnswer'], ['.sections', 'cSections'], ['.nav-next', 'cNext']],
  maker: [['.picks .pick', 'cPick'], ['.pick-wide', 'cSurprise'], ['.nav-next:not(:disabled)', 'cNext']],
};
// Only these start by themselves. A child's page never does: a voice may be
// playing there.
const BY_ITSELF = ['home', 'record', 'lesson'];

const seen = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
const find = (selector) => [...document.querySelectorAll(selector)].find(seen);

let open = null; // the running tour
const shown = new Set(); // also holds when the phone cannot save settings

export const hasTour = (screen) => Boolean(TOURS[screen]);

export function autoTour(screen) {
  const s = store.getSettings();
  if (shown.has(screen) || shown.has('off')) return;
  if (s.tips === false || !BY_ITSELF.includes(screen) || s.toured.includes(screen) || open || document.querySelector('dialog[open]')) return;
  if (!startTour(screen, true)) return;
  shown.add(screen);
  store.saveSettings({ toured: [...s.toured, screen] });
}

export function startTour(screen, auto = false) {
  const steps = (TOURS[screen] || []).filter(([selector]) => find(selector));
  if (!steps.length || open) return false;
  const opener = document.activeElement;
  let at = 0;
  const light = el('div', { class: 'tour-light', 'aria-hidden': 'true' });
  const count = el('p', { class: 'tour-count' });
  const title = el('h2', { id: 'tour-title', class: 'tour-title', tabindex: '-1' });
  const text = el('p', { id: 'tour-text', class: 'tour-text' });
  const skip = button(t('tour.skip'), { kind: 'quiet', cls: 'tour-skip', onclick: () => stop(true) });
  const back = button(t('lesson.back'), { kind: 'soft', iconName: 'back', cls: 'tour-back', onclick: () => show(at - 1) });
  const next = button('', { kind: 'main', cls: 'tour-next', onclick: () => (at === steps.length - 1 ? stop(false) : show(at + 1)) });
  const bubble = el('div', { class: 'tour-bubble' }, el('div', { class: 'tour-head' }, count, skip), title, text, el('div', { class: 'tour-foot' }, back, next));
  const dialog = el('dialog', { class: 'tour', 'aria-labelledby': 'tour-title', 'aria-describedby': 'tour-text' }, light, bubble);

  function place(move = false) {
    const target = find(steps[at][0]);
    light.hidden = !target;
    const height = window.innerHeight;
    const box = bubble.offsetHeight;
    if (!target) { bubble.style.top = `${Math.max(12, (height - box) / 2)}px`; return; }
    const pad = 8;
    let r = target.getBoundingClientRect();
    const room = () => height - r.bottom - pad >= box + 20 || r.top - pad >= box + 20;
    if (move) {
      target.scrollIntoView({ block: 'center' });
      r = target.getBoundingClientRect();
      if (!room()) { window.scrollBy(0, r.top - 12); r = target.getBoundingClientRect(); }
    }
    const top = Math.max(4, r.top - pad);
    const bottom = Math.min(height - 4, r.bottom + pad);
    const left = Math.max(4, r.left - pad);
    const right = Math.min(window.innerWidth - 4, r.right + pad);
    Object.assign(light.style, { top: `${top}px`, left: `${left}px`, width: `${right - left}px`, height: `${bottom - top}px` });
    const below = bottom + 12;
    const above = top - 12 - box;
    // Under the lit part, or over it; with no room for either, at the far end.
    bubble.style.top = `${below + box <= height - 8 ? below : above >= 8 ? above : (top + bottom) / 2 < height / 2 ? height - box - 8 : 8}px`;
  }

  function show(n) {
    at = n;
    const key = steps[at][1];
    count.textContent = t('tour.count', { n: at + 1, total: steps.length });
    title.textContent = t(`tour.${key}`);
    text.textContent = t(`tour.${key}.text`);
    back.hidden = at === 0;
    const last = at === steps.length - 1;
    skip.hidden = last;
    next.querySelector('.btn-label').textContent = t(last ? 'tour.done' : 'lesson.next');
    place(true);
    title.focus({ preventScroll: true });
  }

  function stop(skipped) {
    removeEventListener('resize', moved);
    open = null;
    dialog.close();
    dialog.remove();
    if (opener && opener !== document.body && opener.isConnected) opener.focus({ preventScroll: true });
    // Whoever skips the first tour does not want more of them by themselves.
    if (skipped && auto) { shown.add('off'); store.saveSettings({ tips: false }); window.scrollTo(0, 0); announce(t('tour.off')); }
  }
  const moved = () => place(true);
  dialog.addEventListener('cancel', (e) => { e.preventDefault(); stop(true); });
  addEventListener('resize', moved);
  document.body.append(dialog);
  open = { place: moved };
  dialog.showModal();
  show(0);
  return true;
}

// The walkthrough was turned on again in Family: every tour may run once more.
export function resetTours() { shown.clear(); store.saveSettings({ tips: true, toured: [] }); }

// After a screen is drawn again under a running tour.
export function refreshTour() { if (open) open.place(); }
