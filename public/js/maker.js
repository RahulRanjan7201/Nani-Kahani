// "Make a story" on the child's side: three picture choices, no typing and no
// reading needed. The stories stay on this device.
import { lively } from './stage.js';
import { picture, icon } from './art.js';
import { t } from './i18n.js';
import { el, button, announce } from './ui.js';
import * as store from './store.js';
import * as api from './api.js';
import { getLang, tag } from './i18n.js';

// The same ids as CHOICES in guardrails.js. The server refuses anything else.
export const CHOICES = {
  who: ['elephant', 'parrot', 'girl', 'boy', 'grandmother', 'cloud'],
  where: ['village', 'river', 'train', 'mango_garden', 'fair', 'moonlit_roof'],
  what: ['finds_lost', 'makes_friend', 'helps', 'shares', 'tries_again', 'festival'],
};
const KINDS = Object.keys(CHOICES);
const PER_DAY = 3;
const COUNT_KEY = 'nani-kahani-made';

const today = () => new Date().toLocaleDateString('en-CA');
function madeToday() {
  try { const c = JSON.parse(localStorage.getItem(COUNT_KEY) || '{}'); return c.day === today() ? Number(c.n) || 0 : 0; } catch { return 0; }
}
function countOne() {
  try { localStorage.setItem(COUNT_KEY, JSON.stringify({ day: today(), n: madeToday() + 1 })); } catch { /* the server still counts */ }
}

export function createMaker({ screen, messageScreen, openLesson, playAudio, focusHeading, fillers }) {
  const sounds = new Map();
  let wanted = '';
  // Says the choice's name. Bundled files: no Sarvam call.
  async function say(id) {
    // Not every menu has these sounds yet.
    if (!['hi', 'en', 'mai'].includes(getLang())) return;
    // Maithili has no voice, so its names are said in Hindi.
    const file = `/audio/choices/${getLang() === 'mai' ? 'hi' : getLang()}-${id}.wav`;
    wanted = file;
    try {
      if (!sounds.has(file)) sounds.set(file, await api.soundFile(file));
      if (wanted === file) playAudio([{ blob: sounds.get(file) }], 'choice');
    } catch { /* the picture and the word are still there */ }
  }

  // `from`: { storyLang, childLang, shareId, elder, back, backLabel }
  function open(from) {
    if (madeToday() >= PER_DAY) return resting(from);
    choose(from, {}, 0);
  }

  const stepBack = (from, picks, step) => (step ? choose(from, picks, step - 1) : from.back());

  function choose(from, picks, step) {
    const kind = KINDS[step];
    const root = screen('maker', { nav: false, rerender: () => choose(from, picks, step), back: () => stepBack(from, picks, step) });
    const next = button(t(step === 2 ? 'maker.go' : 'lesson.next'), {
      kind: 'main', iconName: step === 2 ? 'star' : 'next', cls: 'nav-next',
      onclick: () => (step === 2 ? make(from, picks) : choose(from, picks, step + 1)),
    });
    next.disabled = !picks[kind];
    const cards = CHOICES[kind].map((id) => {
      const card = el('button', { type: 'button', class: 'pick', 'aria-pressed': picks[kind] === id ? 'true' : 'false', dataset: { id } },
        el('span', { class: 'pick-pic' }, picture(id)), el('span', { class: 'pick-name', text: t(`ch.${id}`) }));
      card.addEventListener('click', () => {
        picks[kind] = id;
        cards.forEach((c) => c.setAttribute('aria-pressed', c === card ? 'true' : 'false'));
        next.disabled = false;
        say(id);
      });
      return card;
    });
    const surprise = el('button', { type: 'button', class: 'pick pick-wide' },
      el('span', { class: 'pick-pic' }, picture('surprise')), el('span', { class: 'pick-name', text: t('ch.surprise') }));
    surprise.addEventListener('click', () => {
      const random = Object.fromEntries(KINDS.map((k) => [k, picks[k] || CHOICES[k][Math.floor(Math.random() * CHOICES[k].length)]]));
      make(from, random);
      say('surprise');
    });
    const old = button(t('maker.mine'), { kind: 'quiet', iconName: 'quilt', onclick: () => mine(from) });
    old.hidden = true;
    if (step === 0) store.allMade().then((list) => { old.hidden = !list.length; }).catch(() => {});
    root.append(el('section', { class: 'maker lesson' },
      el('h1', { text: t(`maker.${kind}`) }),
      el('div', { class: 'pick-steps', role: 'img', 'aria-label': t('lesson.progress', { n: step + 1, total: 3 }) },
        KINDS.map((k, i) => el('span', { class: `pick-step ${i === step ? 'now' : ''}` }, picks[k] && i !== step ? picture(picks[k]) : null))),
      el('div', { class: 'picks', role: 'group', 'aria-label': t(`maker.${kind}`) }, cards, surprise), old),
    el('div', { class: 'lesson-nav' },
      button(t('lesson.back'), { kind: 'soft', iconName: 'back', cls: 'nav-back', onclick: () => stepBack(from, picks, step) }), next));
    focusHeading();
  }

  let turn = 0;
  async function make(from, picks) {
    const mineTurn = ++turn;
    const root = screen('maker-wait', { nav: false, lockLang: true, back: () => choose(from, picks, 2) });
    const page = el('section', { class: 'message' },
      el('div', { class: 'stitching', 'aria-hidden': 'true' }, KINDS.map((k) => lively(el('span', { class: 'stitch-patch' }, picture(picks[k])), 45000))),
      el('h1', { text: t('maker.wait') }),
      el('p', { class: 'lead', role: 'status', text: t('maker.waitHelp') }));
    root.append(page);
    focusHeading();
    try {
      const made = await api.childStory({ ...picks, storyLang: from.storyLang, childLang: from.childLang, ...(from.shareId ? { share: from.shareId } : {}) });
      const story = {
        id: crypto.randomUUID(), createdAt: Date.now(), lesson: made.lesson, translation: made.translation,
        storyLang: made.storyLang, childLang: made.childLang, written: true, ready: made.ready === true, passes: made.passes, voice: made.voice || null,
        forElder: from.elder || null, // whose name the call button shows, not who told it
      };
      if (!story.ready) { countOne(); await store.putMade(story).catch(() => {}); }
      // The child has left: the story waits in "My stories".
      if (mineTurn === turn && page.isConnected) listen(story, from);
    } catch (err) {
      if (!page.isConnected) return;
      const again = ['offline', 'failed', 'sarvam_failed', 'sarvam_unreachable', 'sarvam_busy', 'slow_down', 'server_error'].includes(err.code);
      if (!again) return resting(from);
      messageScreen({
        name: 'maker', iconName: err.code === 'offline' ? 'wifi' : 'dot', title: err.code === 'offline' ? 'gift.offline' : 'maker.fail', help: err.code === 'offline' ? 'err.offlineHelp' : 'maker.failHelp',
        actionLabel: 'action.tryAgain', action: () => make(from, picks), secondLabel: from.backLabel, second: from.back, back: () => choose(from, picks, 2),
      });
    }
  }

  const listen = (story, from, up = from.back) => openLesson(story, 'made', { key: `m-${story.id}`, up, another: () => open(from), leave: from.back, leaveLabel: from.backLabel, callElder: from.elder || story.forElder });

  // Enough for today, or making is off: old stories can still be heard.
  async function resting(from) {
    const list = await store.allMade().catch(() => []);
    messageScreen({
      name: 'maker', art: 'moon', back: from.back, title: 'maker.rest', help: list.length ? 'maker.restHelp' : 'maker.restNone',
      ...(list.length ? { actionLabel: 'maker.mine', action: () => mine(from), secondLabel: from.backLabel, second: from.back } : { actionLabel: from.backLabel, action: from.back }),
    });
  }

  async function mine(from) {
    let list;
    try { list = await store.allMade(); } catch { list = []; }
    if (!list.length) return from.back();
    const root = screen('maker', { nav: false, rerender: () => mine(from), back: from.back });
    root.append(el('section', { class: 'maker lesson' }, el('h1', { text: t('maker.mine') }),
      el('ul', { class: 'quilt', role: 'list' }, list.map((s, i) => el('li', { class: `patch cloth-${i % 5}` },
        el('button', { type: 'button', class: 'patch-btn', onclick: () => listen(s, from, () => mine(from)) },
          el('span', { class: 'patch-pic' }, picture(s.lesson.pages[0].picture)),
          el('span', { class: 'patch-title', lang: tag(s.storyLang), text: s.lesson.title })))), fillers(list.length))),
    el('div', { class: 'lesson-nav' }, button(t('lesson.back'), { kind: 'soft', iconName: 'back', cls: 'nav-back', onclick: from.back })));
    focusHeading();
  }

  const makeButton = (from, kind = 'soft') => button(t('maker.open'), { kind, iconName: 'star', cls: 'btn-wide btn-make', onclick: () => open(from) });
  return { open, mine, makeButton };
}
