import { picture, icon, giftPatch, PICTURE_NAMES } from './art.js';
import { t, setLang, getLang, loadMenus, guessLang, menus, isUnchecked, storyCode, tag, LANGUAGES, elderName, elderChoice, languageName, LANGUAGE_CODES, ELDERS, formatDate } from './i18n.js';
import { el, button, announce, hideToast, openDialog, confirmDialog, reducedMotion } from './ui.js';
import * as store from './store.js';
import * as api from './api.js';
import { canRecord, startRecording, playPieces, pieceLengths, createEar } from './recorder.js';
import { whichAnswer } from './heard.js';
import { createReader, silence } from './voice.js';
import { createMaker } from './maker.js';
import { createVoiceCopy, canAgree } from './voice-copy.js';
import { createLetter } from './letter.js';
import { showReel } from './videos.js';
import { chime, sparkle, placeSound, hush, confetti, music } from './play.js';
import { createStage, lively } from './stage.js';
import { voicePicker, moodOf } from './voices.js';
import { wordPicture } from './word-art.js';
import { callButton, demoCallButton } from './call.js';
import { canInstall, installButton, installCard } from './install.js';
import { hasTour, autoTour, startTour, refreshTour, resetTours } from './guide.js';

const main = document.getElementById('main');
const state = { settings: store.getSettings(), sharing: false, making: true, mode: 'grand', rerender: null, busy: false };

// ---------- page frame ----------

function screen(name, { nav = true, rerender = null, lockLang = false, keepAudio = false } = {}) {
  state.rerender = rerender;
  document.body.dataset.screen = name;
  document.body.classList.toggle('no-nav', !nav || state.mode !== 'grand');
  document.getElementById('lang-switch').hidden = lockLang;
  document.getElementById('help').hidden = !hasTour(name);
  queueMicrotask(() => { fitBar(); refreshTour(); }); // the screen is drawn by then
  document.querySelectorAll('[data-nav]').forEach((a) => {
    if (a.dataset.nav === name) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
  if (!keepAudio) { stopAudio(); music.rest(); }
  hideToast();
  document.querySelector('.topbar .lesson-close')?.remove();
  main.replaceChildren();
  window.scrollTo(0, 0);
  return main;
}

// Like append, but skips missing parts (append would show them as "null").
function put(parent, ...kids) { parent.append(...kids.flat().filter(Boolean)); }

function focusHeading() {
  const h = main.querySelector('h1');
  if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); }
}

// Close sits in the top bar, in place of the app's name on a phone: a whole
// row more for the story.
function closeButton(onclick) {
  document.querySelector('.topbar .brand').after(button(t('lesson.close'), { kind: 'quiet', iconName: 'close', cls: 'lesson-close', onclick }));
}

// A word too long for its button gets smaller letters: it is never broken in
// the middle, unless even 14px is too wide.
function fitWord(e) {
  e.style.fontSize = '';
  e.classList.remove('break-word');
  if (!e.offsetWidth || e.scrollWidth <= e.clientWidth) return;
  let size = parseFloat(getComputedStyle(e).fontSize);
  while (size > 14 && e.scrollWidth > e.clientWidth) { size -= 1; e.style.fontSize = `${size}px`; }
  if (e.scrollWidth > e.clientWidth) e.classList.add('break-word');
}

// The bar at the bottom is taller in languages with long words. The page
// keeps that much room free, so nothing hides behind it.
function fitBar() {
  document.querySelectorAll('.brand-name, .section-name, .lesson-nav .btn-label, .bottombar span').forEach(fitWord);
  const bar = [...document.querySelectorAll('.lesson-nav, .bottombar')].find((b) => b.offsetHeight);
  if (bar) document.documentElement.style.setProperty('--nav-h', `${Math.max(76, bar.offsetHeight)}px`);
  document.documentElement.style.setProperty('--top-h', `${document.querySelector('.topbar').offsetHeight}px`);
  moreBelow();
}

// When a lesson page is longer than the screen, a small arrow over the bottom
// bar says so. It goes away at the end of the page.
function moreBelow() {
  const nav = main.querySelector('.lesson-nav');
  if (!nav) return;
  const left = document.scrollingElement.scrollHeight - window.innerHeight - window.scrollY;
  nav.classList.toggle('more', left > 8);
}

function buildChrome() {
  addEventListener('resize', fitBar);
  addEventListener('scroll', moreBelow, { passive: true });
  new ResizeObserver(moreBelow).observe(main);
  document.fonts?.addEventListener?.('loadingdone', fitBar);
  const sw = document.getElementById('lang-switch');
  sw.addEventListener('click', pickLanguage);
  document.getElementById('help').addEventListener('click', () => startTour(document.body.dataset.screen));
  document.querySelectorAll('[data-nav]').forEach((a) => a.addEventListener('click', (e) => {
    e.preventDefault();
    const to = a.dataset.nav;
    if (to === 'home') showHome();
    if (to === 'record') showRecord();
    if (to === 'family') showFamily();
  }));
  const banner = document.getElementById('offline');
  const sync = () => { banner.hidden = navigator.onLine; banner.textContent = t('offline.banner'); };
  addEventListener('online', sync);
  addEventListener('offline', sync);
  sync();
  labelChrome();
}

// Every menu language, each in its own script.
function pickLanguage() {
  openDialog({
    title: t('lang.title'),
    build(body, d) {
      body.append(el('div', { class: 'lang-list' }, menus().map((l) => el('button', {
        type: 'button', class: 'btn btn-soft lang-pick', lang: tag(`${l}-IN`), 'aria-pressed': l === getLang() ? 'true' : 'false',
        onclick: async () => { d.close(); await useLanguage(l); if (state.rerender) state.rerender(); },
      }, el('span', { class: 'btn-label', text: LANGUAGES[l] })))), isUnchecked() ? el('p', { class: 'hint', text: t('lang.check') }) : '');
    },
  });
}

async function useLanguage(l) {
  if (!await setLang(l)) { announce(errorLine('offline')); return; }
  state.settings = store.saveSettings({ uiLang: l });
  labelChrome();
}

function labelChrome() {
  const sw = document.getElementById('lang-switch');
  sw.querySelector('.btn-label').textContent = LANGUAGES[getLang()];
  sw.setAttribute('aria-label', `${LANGUAGES[getLang()]}. ${t('langSwitchLabel')}`);
  document.querySelector('#help .btn-label').textContent = t('help');
  document.querySelector('.brand-name').textContent = t('app');
  document.title = t('app');
  document.querySelectorAll('[data-nav-label]').forEach((s) => { s.textContent = t(s.dataset.navLabel); });
  document.querySelectorAll('nav[data-nav-region]').forEach((n) => n.setAttribute('aria-label', t('nav.label')));
  document.getElementById('offline').textContent = t('offline.banner');
  fitBar();
}

// A designed screen for errors, empty and offline states: one clear next step.
// Texts are i18n keys, so the screen can switch language.
function messageScreen(opts) {
  const { name = 'message', iconName = 'dot', title, help, note, actionLabel, action, secondLabel, second, nav = false, art } = opts;
  const root = screen(name, { nav, rerender: () => messageScreen(opts) });
  root.append(el('section', { class: 'message' },
    art ? el('div', { class: 'message-art' }, picture(art)) : el('div', { class: 'message-icon' }, icon(iconName)),
    el('h1', { text: t(title) }),
    help ? el('p', { class: 'lead', text: t(help) }) : null,
    note ? el('p', { class: 'note', text: t(note) }) : null,
    el('div', { class: 'stack' },
      actionLabel ? button(t(actionLabel), { kind: 'main', onclick: action }) : null,
      secondLabel ? button(t(secondLabel), { kind: 'quiet', onclick: second }) : null)));
  focusHeading();
}

function errorText(code) {
  if (code === 'offline') return ['err.offline', 'err.offlineHelp', 'wifi'];
  if (code === 'no_speech') return ['err.noSpeech', 'err.noSpeechHelp', 'mic'];
  if (code === 'slow_down' || code === 'sarvam_busy') return ['err.busy', 'err.busyHelp', 'dot'];
  if (code === 'unsafe_topic') return ['err.topic', 'err.topicHelp', 'pen'];
  if (code === 'not_safe') return ['err.notSafe', 'err.notSafeHelp', 'mic'];
  if (code === 'not_approved') return ['err.oldStory', 'err.oldStoryHelp', 'dot'];
  if (code === 'daily_limit') return ['err.dailyLimit', 'err.dailyLimitHelp', 'dot'];
  if (code === 'no_credits') return ['err.noCredits', 'err.noCreditsHelp', 'dot'];
  if (code === 'no_key') return ['err.noKey', 'err.noKeyHelp', 'dot'];
  return ['err.failed', 'err.failedHelp', 'dot'];
}

// One line for a small message: what happened, and what to do.
function errorLine(code) {
  const [title, help] = errorText(code).map((k) => t(k));
  return `${title}${/[.!?।]$/.test(title) ? '' : '.'} ${help}`;
}

// ---------- audio ----------

// Soft music while a story plays, if the family wants it.
const playMusic = (yes) => { if (yes && state.settings.music !== false) music.play(); else music.rest(); };

let player = null;
const audioSubs = new Set();
const notifyAudio = () => audioSubs.forEach((f) => f());
function playAudio(pieces, kind, audio, onDone) {
  stopAudio();
  const p = playPieces(pieces, { audio, onDone, onEnd: () => { if (player === p) { player = null; notifyAudio(); } } });
  p.kind = kind;
  player = p;
  hush();
  notifyAudio();
  return p;
}
const maker = createMaker({ screen, messageScreen, openLesson, playAudio, focusHeading, fillers });
const letter = createLetter({ screen, messageScreen, focusHeading, errorText, makeLesson: (job) => makeLesson(job), home: () => showHome() });
const voiceCopy = createVoiceCopy({ screen, messageScreen, focusHeading, playAudio, errorText, getElder: () => state.settings.elder });
function stopAudio() { if (player) { const p = player; player = null; p.stop(); notifyAudio(); } }

// ---------- home: the quilt ----------

function statusOf(story) {
  if (story.result) {
    const name = story.nickname;
    return { key: 'finished', text: name ? t('status.finishedBy', { name }) : t('status.finished'), iconName: 'star' };
  }
  if (story.share && new Date(story.share.expiresAt).getTime() > Date.now()) return { key: 'sent', text: t('status.sent'), iconName: 'send' };
  return { key: 'notSent', text: t('status.notSent'), iconName: 'dot' };
}

// A recording whose lesson is not made yet, or could not be made.
function draftPatch(draft, i) {
  return el('li', { class: `patch patch-draft cloth-${i % 5}` },
    el('button', { type: 'button', class: 'patch-btn', onclick: () => openDraft(draft) },
      el('span', { class: 'patch-pic empty-pic' }, icon('mic')),
      el('span', { class: 'patch-title', text: t('draft.title') }),
      el('span', { class: 'patch-status', text: t('draft.status', { date: formatDate(draft.createdAt) }) })));
}

function openDraft(draft) {
  openDialog({
    title: t('draft.title'),
    build(body, d) {
      body.append(el('p', { class: 'sheet-text', text: t('draft.text') }), el('div', { class: 'stack' },
        button(t('draft.make'), { kind: 'main', iconName: 'mic', onclick: () => { d.close(); makeLesson({ ...draft }); } }),
        button(t('draft.delete'), { kind: 'soft', iconName: 'trash', onclick: async () => {
          d.close();
          if (!await confirmDialog({ title: t('record.dropTitle'), text: t('draft.deleteText'), yes: t('record.drop'), no: t('draft.keep'), safe: true })) return;
          await store.deleteStory(draft.id);
          showHome();
        } })));
    },
  });
}

// One idea for the next story, once the child has finished this one. Stories
// made before ideas existed get one of the fixed ones.
function nextIdea(story) {
  if (story.lesson.idea) return { text: story.lesson.idea, lang: tag(story.storyLang) };
  return { text: t(`record.idea${(new Date(story.createdAt).getDate() % 3) + 1}`), lang: getLang() };
}

const appTag = (story) => t(story.letter ? 'letter.tag' : 'written.tag');

function patchFor(story, i) {
  if (story.draft) return draftPatch(story, i);
  const s = statusOf(story);
  const title = story.lesson.title;
  const idea = s.key === 'finished' ? nextIdea(story) : null;
  return el('li', { class: `patch cloth-${i % 5} ${s.key === 'finished' ? 'patch-finished' : ''}` },
    el('button', { type: 'button', class: 'patch-btn', onclick: () => openLesson(story, 'grand'), 'aria-label': `${title}. ${story.written ? `${appTag(story)}. ` : ''}${s.text}${idea ? `. ${t('idea.label')} ${idea.text}` : ''}` },
      el('span', { class: 'patch-pic' }, picture(story.lesson.pages[0].picture)),
      el('span', { class: 'patch-title', text: title, lang: tag(story.storyLang) }),
      story.written ? el('span', { class: 'patch-tag', text: appTag(story) }) : null,
      el('span', { class: `patch-status status-${s.key}` }, icon(s.iconName), el('span', { text: s.text })),
      idea ? el('span', { class: 'patch-idea' }, el('span', { class: 'patch-idea-head', text: t('idea.short') }), el('span', { lang: tag(idea.lang), text: idea.text })) : null));
}

// Plain cloth patches fill the last row, so the quilt is always a full
// rectangle with 2 columns (phones) or 3 (larger screens).
function fillers(n) {
  const want = Math.max(6, Math.ceil(n / 6) * 6) - n;
  return Array.from({ length: want }, (_, k) => el('li', { class: `patch patch-plain cloth-${(n + k + 1) % 5}`, 'aria-hidden': 'true' }));
}

// The one thing worth doing next, so nobody has to look for it: make a lesson
// from a kept recording, send the newest story, or tell the next one.
function nextCard(stories) {
  const draft = stories.find((s) => s.draft);
  const story = draft || stories[0];
  if (!story) return null;
  let art = 'boy';
  let text;
  let act;
  if (draft) {
    art = 'grandmother';
    text = el('span', { text: t('step.draft') });
    act = button(t('draft.make'), { kind: 'soft', iconName: 'next', onclick: () => makeLesson({ ...draft }) });
  } else if (story.result) {
    const idea = nextIdea(story);
    text = [el('span', { text: story.nickname ? t('step.finishedBy', { name: story.nickname }) : t('step.finished') }), el('span', { class: 'next-idea', lang: tag(idea.lang), text: idea.text })];
    act = button(t('idea.tell'), { kind: 'soft', iconName: 'mic', onclick: () => showRecord({ idea }) });
  } else if (!story.share && state.sharing) {
    art = story.lesson.pages[0].picture;
    text = el('span', { text: story.nickname ? t('step.sendTo', { name: story.nickname }) : t('step.send') });
    act = button(t('send.button'), { kind: 'soft', iconName: 'send', onclick: () => openSend(story) });
  } else return null;
  return el('section', { class: 'next-card', 'aria-label': t('step.head') },
    el('span', { class: 'next-pic' }, picture(art)),
    el('div', { class: 'next-words' }, el('h2', { text: t('step.head') }), el('p', {}, text)), act);
}

async function showHome() {
  const root = screen('home', { rerender: showHome });
  root.append(el('section', { class: 'message quiet-load' }, el('p', { class: 'lead', text: t('home.loading') })));
  let stories;
  try {
    stories = await store.allStories();
  } catch {
    return messageScreen({ name: 'home', nav: true, title: 'home.storageError', help: 'home.storageHelp', actionLabel: 'action.tryAgain', action: showHome, secondLabel: 'home.sample', second: () => openSample({ fromHome: true }) });
  }
  if (document.body.dataset.screen !== 'home') return;
  root.replaceChildren(
    el('section', { class: 'home' },
      el('h1', { class: 'home-title', text: t('home.title') }),
      stories.some((s) => !s.draft) ? null : el('p', { class: 'lead home-pitch', text: t('home.pitch') }),
      button(t('home.tell'), { kind: 'main', iconName: 'mic', cls: 'btn-wide', onclick: showRecord }),
      button(t('home.sample'), { kind: 'soft', iconName: 'play', cls: 'btn-wide btn-sample', onclick: () => openSample({ fromHome: true }) }),
      videosButton(showHome),
      nextCard(stories),
      installCard(),
      el('ul', { class: 'quilt', role: 'list' },
        stories.length ? [...stories.map(patchFor), ...fillers(stories.length)] : el('li', { class: 'patch patch-empty' },
          el('button', { type: 'button', class: 'patch-btn', onclick: showRecord },
            lively(el('span', { class: 'patch-pic empty-scene' }, picture('moonlit_roof'))),
            el('span', { class: 'patch-title', text: t('home.empty') }),
            el('span', { class: 'patch-status', text: t('home.emptyHint') })))),
      el('p', { class: 'visitors', hidden: true })));
  showVisitors();
  focusHeading();
  refreshTour();
  autoTour('home');
  checkResults(stories);
}

// The number of visitors, at the bottom of home. Hidden if it is not known.
function showVisitors() {
  const line = main.querySelector('.visitors');
  if (!line || !Number.isInteger(state.visitors)) return;
  line.textContent = t('home.visitors', { n: state.visitors.toLocaleString('en-IN') });
  line.hidden = false;
}

// Each browser counts once. Shared story links are never counted.
async function countVisit() {
  const KEY = 'nani-kahani-visited';
  try {
    const first = !localStorage.getItem(KEY); // no storage: not counted
    const out = await api.visit(first);
    if (out.counted) localStorage.setItem(KEY, '1');
    state.visitors = out.visitors;
    showVisitors();
  } catch { /* the number is only a nicety */ }
}

// Asks the server whether the child has finished. Runs when home opens and
// when the tab becomes visible again, never on a timer.
let checking = false;
async function checkResults(stories) {
  if (checking || !state.sharing || !navigator.onLine) return;
  checking = true;
  let changed = false;
  try {
    for (const story of stories || await store.allStories()) {
      if (!story.share || story.result) continue;
      try {
        const out = await api.readResult(story.share.id, story.share.ownerKey);
        if (out.result) { story.result = out.result; changed = true; await store.putStory(story); }
      } catch (err) {
        if (err.status === 404 || err.status === 403) { story.share = null; changed = true; await store.putStory(story); }
      }
    }
  } finally { checking = false; }
  if (changed && document.body.dataset.screen === 'home') showHome();
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && state.mode === 'grand' && document.body.dataset.screen === 'home') checkResults();
});

// ---------- family ----------

function showFamily() {
  const root = screen('family', { rerender: showFamily });
  const s = store.getSettings(); // the tour may have changed the tips setting
  const form = el('form', { class: 'family', novalidate: true });
  const elderSet = el('fieldset', { class: 'choices elder-set' }, el('legend', { text: t('family.elder') }),
    ...ELDERS.map((e) => el('label', { class: 'choice' },
      el('input', { type: 'radio', name: 'elder', value: e, checked: s.elder === e }), el('span', { text: elderChoice(e) }))));
  const nameInput = el('input', { id: 'f-name', name: 'nickname', type: 'text', maxlength: '24', autocomplete: 'off', value: s.nickname, 'aria-describedby': 'f-name-hint' });
  const langSelect = el('select', { id: 'f-lang', name: 'childLang' },
    ...LANGUAGE_CODES.map((c) => el('option', { value: c, selected: s.childLang === c, text: languageName(c) })));
  const uiSet = el('div', { class: 'field' }, el('label', { for: 'f-ui', text: t('family.appLang') }),
    el('select', { id: 'f-ui', name: 'uiLang' }, ...menus().map((l) => el('option', { value: l, selected: l === getLang(), text: LANGUAGES[l] }))));
  form.append(
    el('h1', { text: t('family.title') }),
    el('p', { class: 'lead', text: t('family.intro') }),
    elderSet,
    el('div', { class: 'field' }, el('label', { for: 'f-name', text: t('family.child') }), nameInput, el('p', { id: 'f-name-hint', class: 'hint', text: t('family.childHint') })),
    el('div', { class: 'field' }, el('label', { for: 'f-lang', text: t('family.childLang') }), langSelect),
    uiSet,
    el('div', { class: 'field' },
      el('label', { class: 'choice choice-check' }, el('input', { type: 'checkbox', name: 'makeStory', checked: s.makeStory !== false, 'aria-describedby': 'f-make-hint' }), el('span', { text: t('family.make') })),
      el('p', { id: 'f-make-hint', class: 'hint', text: t('family.makeHint') })),
    el('div', { class: 'field' },
      el('label', { class: 'choice choice-check' }, el('input', { type: 'checkbox', name: 'tips', checked: s.tips !== false, 'aria-describedby': 'f-tips-hint' }), el('span', { text: t('family.tips') })),
      el('p', { id: 'f-tips-hint', class: 'hint', text: t('family.tipsHint') })),
    button(t('family.save'), { kind: 'main', cls: 'btn-wide', type: 'submit' }),
    canInstall() ? el('div', { class: 'field family-install' }, el('h2', { text: t('install.title') }), el('p', { class: 'hint', text: t('install.text') }), installButton()) : '');
  form.querySelector('button[type="submit"]')?.setAttribute('type', 'submit');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const data = new FormData(form);
    const uiLang = menus().includes(data.get('uiLang')) ? data.get('uiLang') : getLang();
    const tips = data.get('tips') !== null;
    if (tips && store.getSettings().tips === false) resetTours();
    state.settings = store.saveSettings({
      tips,
      elder: ELDERS.includes(data.get('elder')) ? data.get('elder') : 'nani',
      nickname: String(data.get('nickname') || '').trim().slice(0, 24),
      childLang: LANGUAGE_CODES.includes(data.get('childLang')) ? data.get('childLang') : 'en-IN',
      makeStory: data.get('makeStory') !== null,
    });
    if (uiLang !== getLang()) { await useLanguage(uiLang); showFamily(); }
    announce(t('family.saved'));
  });
  root.append(form);
  focusHeading();
  loadConfig().then(() => state.copying && voiceCopy.familyPart(showFamily)).then((part) => { if (part && form.isConnected) form.append(part); });
}

// ---------- recording ----------

function fmt(ms) {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function showRecord({ idea } = {}) {
  if (!canRecord()) {
    return messageScreen({ name: 'record', iconName: 'mic', title: 'record.unsupported', help: 'record.unsupportedHelp', actionLabel: 'write.open', action: showWrite, secondLabel: 'action.home', second: showHome });
  }
  const root = screen('record', { nav: false, rerender: () => showRecord({ idea }) });
  const ideas = el('div', { class: 'ideas' },
    idea ? el('p', { class: 'ideas-next' }, icon('sun'), el('span', { lang: tag(idea.lang), text: idea.text })) : null,
    el('p', { class: 'ideas-head', text: t('record.ideas') }),
    el('ul', { class: 'ideas-list' },
      [['kite', 'record.idea1'], ['diya', 'record.idea2'], ['food', 'record.idea3']].map(([pic, key]) =>
        el('li', {}, el('span', { class: 'idea-pic' }, picture(pic)), el('span', { text: t(key) })))));
  const timer = el('p', { class: 'timer', role: 'timer', 'aria-live': 'off', text: t('record.timer', { time: '0:00' }) });
  const stitches = el('div', { class: 'stitch-line', role: 'img', 'aria-label': t('record.level') });
  const status = el('p', { class: 'lead record-status', 'aria-live': 'polite', text: t('record.hint') });
  const big = el('button', { type: 'button', class: 'rec-btn', 'aria-label': t('record.startLabel') },
    icon('mic'), el('span', { class: 'rec-word', text: t('record.start') }));
  const cancel = button(t('record.cancel'), { kind: 'quiet', onclick: cancelNow });
  const write = button(t('write.open'), { kind: 'soft', iconName: 'pen', cls: 'btn-write', onclick: showWrite });
  const fromLetter = button(t('letter.open'), { kind: 'soft', iconName: 'camera', cls: 'btn-letter', onclick: letter.open });
  let rec = null;
  let recordedMs = 0;
  let asking = null; // the open "Delete this recording?" question

  async function stopNow() {
    if (!rec) return;
    const r = rec;
    rec = null;
    big.disabled = true;
    const out = await r.stop();
    // The 2 minutes can run out while we ask: wait for the answer first.
    if (asking && await asking) return;
    finished(out);
  }

  // Recording goes on while we ask, so a wrong tap loses nothing.
  async function cancelNow() {
    if (rec && recordedMs > 3000) {
      asking = confirmDialog({ title: t('record.dropTitle'), text: t('record.dropText'), yes: t('record.drop'), no: t('record.keep'), safe: true });
      const drop = await asking;
      asking = null;
      if (!drop) return;
    }
    if (rec) { rec.cancel(); rec = null; }
    showHome();
  }

  big.addEventListener('click', async () => {
    if (rec) return stopNow();
    big.disabled = true;
    try {
      rec = await startRecording({
        onTick: (ms) => { recordedMs = ms; timer.textContent = t('record.timer', { time: fmt(ms) }); },
        onLevel: (lv) => addStitch(stitches, lv),
        onAutoStop: stopNow,
      });
    } catch {
      return messageScreen({ name: 'record', iconName: 'mic', title: 'record.micError', help: 'record.micHelp', actionLabel: 'action.tryAgain', action: showRecord, secondLabel: 'action.home', second: showHome });
    }
    // Left the screen while the phone was asking for the microphone.
    if (!big.isConnected) { rec.cancel(); rec = null; return; }
    big.disabled = false;
    ideas.hidden = true;
    write.hidden = true;
    fromLetter.hidden = true;
    root.classList.add('recording');
    big.setAttribute('aria-label', t('record.stop'));
    big.replaceChildren(icon('stop'), el('span', { class: 'rec-word', text: t('record.stop') }));
    big.classList.add('on');
    status.textContent = t('record.listening');
    document.getElementById('lang-switch').hidden = true;
    document.getElementById('help').hidden = true;
  });

  function finished(out) {
    if (!out.pieces.length || out.ms < 5000) {
      return messageScreen({ name: 'record', iconName: 'mic', title: 'record.tooShort', help: 'record.tooShortHelp', actionLabel: 'action.recordAgain', action: showRecord, secondLabel: 'action.home', second: showHome });
    }
    makeLesson({ id: crypto.randomUUID(), createdAt: Date.now(), recording: out.pieces });
  }

  root.append(el('section', { class: 'record' },
    el('h1', { text: t('record.title') }), ideas, el('div', { class: 'rec-stage' }, big, timer, stitches), status, write, fromLetter, cancel));
  focusHeading();
  autoTour('record');
}

// ---------- the app writes a story ----------

// Shown on every app-written story, so a child never mistakes the computer
// voice for their grandparent's.
function madeLabel() {
  return el('p', { class: 'written-label' }, icon('star'), el('span', { text: t('made.label') }));
}

function copyLabel(elder) {
  return el('p', { class: 'written-label' }, icon('pen'), el('span', { text: t('copy.label', { elder: elderName(elder) }) }));
}

// The words are the grandparent's, from their letter. The voice is not.
function letterLabel(elder) {
  return el('p', { class: 'written-label' }, icon('pen'), el('span', { text: t('letter.label', { elder: elderName(elder) }) }));
}

function writtenLabel(ready = false) {
  return el('p', { class: 'written-label' }, icon('pen'), el('span', { text: t(ready ? 'ready.label' : 'written.label') }));
}

const WRITE_IDEAS = [['bird', 'write.idea1'], ['diya', 'write.idea2'], ['kite', 'write.idea3']];

function showWrite() {
  const root = screen('write', { nav: false, rerender: showWrite });
  const form = el('form', { class: 'family write', novalidate: true });
  const err = el('p', { id: 'w-error', class: 'send-error', role: 'alert' });
  const ideaSet = el('fieldset', { class: 'choices idea-choices' }, el('legend', { text: t('write.ideas') }),
    ...WRITE_IDEAS.map(([pic, key], i) => el('label', { class: 'choice idea-choice' },
      el('input', { type: 'radio', name: 'idea', value: String(i), checked: i === 0 }),
      el('span', { class: 'idea-pic' }, picture(pic)), el('span', { text: t(key) }))));
  const own = el('input', { id: 'w-own', name: 'own', type: 'text', maxlength: '80', autocomplete: 'off', 'aria-describedby': 'w-own-hint w-error' });
  const lang = el('select', { id: 'w-lang', name: 'storyLang' },
    ...LANGUAGE_CODES.map((c) => el('option', { value: c, selected: c === storyCode(), text: languageName(c) })));
  // Typing your own idea replaces the picked one, and the other way round.
  own.addEventListener('input', () => { if (own.value.trim()) ideaSet.querySelectorAll('input').forEach((r) => { r.checked = false; }); err.textContent = ''; });
  ideaSet.addEventListener('change', () => { own.value = ''; err.textContent = ''; });
  // The story follows the language the idea is typed in, unless somebody
  // picked another one. Sarvam finds it, also when it is in English letters.
  const langNote = el('p', { id: 'w-lang-note', class: 'hint', role: 'status' });
  let picked = false;
  let looking = null;
  lang.addEventListener('change', () => { picked = true; langNote.textContent = ''; });
  const findLanguage = () => {
    const text = own.value.trim();
    if (!text || picked || looking?.text === text) return looking?.done;
    const done = api.whichLanguage(text).then(({ language }) => {
      if (picked || own.value.trim() !== text || !LANGUAGE_CODES.includes(language)) return;
      langNote.textContent = language === lang.value ? '' : t('write.langFound', { language: languageName(language) });
      lang.value = language;
    }).catch(() => {}); // the language on the screen is used
    looking = { text, done };
    return done;
  };
  own.addEventListener('change', findLanguage);
  const { length } = state.settings;
  const lengthSet = el('fieldset', { class: 'choices length-choices' }, el('legend', { text: t('length.label') }),
    ...['short', 'long'].map((v) => el('label', { class: 'choice' }, el('input', { type: 'radio', name: 'length', value: v, checked: v === (length === 'long' ? 'long' : 'short') }), el('span', { text: t(`length.${v}`) }))));
  const reads = voicePicker({ id: 'w-speaker', value: state.settings.speaker, hear: hearVoice(() => (lang.value === 'mai-IN' ? 'hi-IN' : lang.value), () => state.settings.elder) });
  // A copy of the grandparent's voice, if they agreed to one (voice-copy.js).
  let voice = null;
  // Their own copy reads instead of a computer voice, so there is none to pick.
  const showReads = () => { reads.node.hidden = Boolean(voice && useCopy.checked); };
  const useCopy = el('input', { type: 'checkbox', name: 'copy', checked: true, 'aria-describedby': 'w-copy-hint' });
  const copyBox = el('div', { class: 'field', hidden: true });
  loadConfig().then(() => (state.copying ? voiceCopy.ready() : undefined)).then((v) => {
    if (v === undefined || (!v && !canAgree())) return;
    voice = v;
    useCopy.addEventListener('change', showReads);
    showReads();
    copyBox.append(...(v ? [el('label', { class: 'choice choice-check' }, useCopy, el('span', { text: t('copy.use') })), el('p', { id: 'w-copy-hint', class: 'hint', text: t('copy.useHint', { elder: elderName(state.settings.elder) }) })]
      : [button(t('copy.add'), { kind: 'soft', iconName: 'mic', cls: 'btn-wide btn-add-voice', onclick: () => voiceCopy.setup(showWrite) }), el('p', { class: 'hint', text: t('copy.title') })]));
    copyBox.hidden = false;
  });
  form.append(
    el('h1', { text: t('write.title') }),
    el('p', { class: 'lead', text: t('write.intro') }),
    ideaSet,
    el('div', { class: 'field' }, el('label', { for: 'w-own', text: t('write.own') }), own, el('p', { id: 'w-own-hint', class: 'hint', text: t('write.ownHint') })),
    el('div', { class: 'field' }, el('label', { for: 'w-lang', text: t('write.lang') }), lang, langNote),
    lengthSet,
    copyBox,
    reads.node,
    err,
    el('div', { class: 'stack' },
      button(t('write.go'), { kind: 'main', iconName: 'pen', cls: 'btn-wide', type: 'submit' }),
      button(t('record.cancel'), { kind: 'quiet', onclick: showHome })));
  form.querySelector('.btn-main')?.setAttribute('type', 'submit');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const idea = form.querySelector('input[name="idea"]:checked');
    const topic = own.value.trim() || (idea ? t(WRITE_IDEAS[Number(idea.value)][1]) : '');
    if (!topic) { err.textContent = t('write.need'); own.focus(); return; }
    const go = form.querySelector('.btn-main');
    if (go.disabled) return;
    go.disabled = true;
    if (own.value.trim()) await findLanguage();
    if (!form.isConnected) return;
    // Remembered for the next story.
    state.settings = store.saveSettings({ length: form.querySelector('input[name="length"]:checked').value, speaker: reads.value() });
    stopAudio();
    makeLesson({ voice: voice && useCopy.checked ? voice : null, length: state.settings.length, topic: topic.slice(0, 80), storyLang: LANGUAGE_CODES.includes(lang.value) ? lang.value : 'hi-IN' });
  });
  root.append(form);
  focusHeading();
}

// Says a short greeting in a voice, so it can be chosen by ear.
const hearVoice = (lang, elder) => async (speaker, b) => {
  try {
    const { audio } = await api.tryVoice(lang(), elder(), speaker);
    if (b.isConnected) playAudio([{ blob: api.base64ToBlob(audio, 'audio/wav') }], 'try-voice');
  } catch (err) { if (b.isConnected) announce(errorLine(err.code)); }
};

function addStitch(line, level) {
  const s = document.createElement('span');
  s.className = 'stitch';
  s.style.setProperty('--h', `${Math.round(4 + level * 40)}px`);
  line.append(s);
  while (line.children.length > 60) line.firstChild.remove();
}

// ---------- making the lesson: real steps only ----------

async function makeLesson(job) {
  const s = state.settings;
  const steps = job.letter ? [t('make.step2')] : job.topic ? [t('make.write'), ...(job.voice ? [t('copy.step')] : [])] : [t('make.step1'), t('make.step2')];
  // One gentle line for the step that is really running.
  const lines = job.letter ? ['make.line2'] : job.topic ? ['make.lineWrite', 'copy.line'] : ['make.line1', 'make.line2'];
  const draw = (current) => {
    const root = screen('making', { nav: false, lockLang: true });
    root.append(el('section', { class: 'making' },
      el('h1', { text: t('make.title') }),
      el('ol', { class: 'steps' }, steps.map((label, i) => {
        const st = i < current ? 'done' : i === current ? 'now' : 'next';
        return el('li', { class: `step step-${st}`, 'aria-current': st === 'now' ? 'step' : null },
          icon(st === 'done' ? 'check' : 'dot'),
          el('span', { class: 'step-label', text: label }),
          el('span', { class: 'step-state', text: t(st === 'done' ? 'make.done' : st === 'now' ? 'make.now' : 'make.next') }));
      })),
      el('p', { class: 'lead make-line', text: t(lines[current]) }),
      el('p', { class: 'hint', text: t('make.wait') })));
    focusHeading();
  };
  // The recording is saved before anything can go wrong, and stays on the
  // quilt until its lesson is made.
  let draftSaved = false;
  const keepDraft = async () => {
    try {
      await store.putStory({ id: job.id, createdAt: job.createdAt, draft: true, recording: job.recording, transcript: job.transcript || null, storyLang: job.storyLang || null });
      draftSaved = true;
    } catch { /* storage full or blocked: go on without it */ }
  };
  const kept = () => (job.topic || job.letter ? null : draftSaved ? 'draft.kept' : 'draft.notKept');
  const fail = (err) => {
    const [title, help, ic] = errorText(err.code);
    const again = err.code === 'no_speech';
    // The only copy is on this page: do not offer a way to lose it.
    if (!job.topic && !job.letter && !draftSaved && !again) {
      return messageScreen({ name: 'making', iconName: ic, title, help, note: kept(), actionLabel: 'action.tryAgain', action: () => makeLesson(job) });
    }
    // Trying again right now cannot work, so going home is the main choice.
    if (['daily_limit', 'no_credits', 'no_key'].includes(err.code)) {
      return messageScreen({ name: 'making', iconName: ic, title, help, note: kept(), actionLabel: 'action.home', action: showHome, secondLabel: 'action.tryAgain', second: () => makeLesson(job) });
    }
    // Another try with the same words cannot work: pick another topic.
    if (err.code === 'unsafe_topic') {
      return messageScreen({ name: 'making', iconName: ic, title, help, actionLabel: 'action.otherTopic', action: showWrite, secondLabel: 'action.home', second: showHome });
    }
    messageScreen({
      name: 'making', iconName: ic, title, help, note: kept(),
      actionLabel: again ? 'action.recordAgain' : 'action.tryAgain',
      action: again ? showRecord : () => makeLesson(job),
      secondLabel: 'action.home', second: showHome,
    });
  };
  try {
    if (job.topic) {
      draw(0);
      const made = await api.writeStory({ topic: job.topic, storyLang: job.storyLang, childLang: s.childLang, elder: s.elder, nickname: s.nickname, length: job.length });
      let copy = null;
      if (job.voice) {
        draw(1);
        const texts = made.voice ? made.voice.pages : made.lesson.pages.map((p) => p.text);
        copy = await api.copyVoice(job.voice, texts, made.passes.pages, made.voice ? 'hi-IN' : made.storyLang).catch(() => null);
      }
      await save(made, { written: true, recording: [], copy });
      if (job.voice && !copy) announce(t('copy.fail'));
      return;
    }
    if (job.letter) {
      draw(0);
      const made = await api.makeLesson({ transcript: job.transcript, letter: true, storyLang: job.storyLang, childLang: s.childLang, elder: s.elder, nickname: s.nickname });
      return await save(made, { written: true, letter: true, recording: [] });
    }
    draw(job.transcript ? 1 : 0);
    await keepDraft();
    if (!job.transcript) {
      const heard = await api.transcribe(job.recording, 'story');
      job.transcript = heard.transcript;
      job.storyLang = heard.language || 'hi-IN';
      await keepDraft(); // trying again will not pay for hearing it twice
    }
    draw(1);
    const made = await api.makeLesson({ transcript: job.transcript, storyLang: job.storyLang, childLang: s.childLang, elder: s.elder, nickname: s.nickname });
    await save(made, { written: false, recording: job.recording });
  } catch (err) {
    fail(err);
  }

  async function save(made, extra) {
    const story = {
      id: job.id || crypto.randomUUID(), createdAt: job.createdAt || Date.now(), lesson: made.lesson, translation: made.translation,
      seal: made.seal, passes: made.passes, ready: made.ready === true, voice: made.voice || null, instead: made.instead === true,
      storyLang: made.storyLang, childLang: made.childLang, elder: s.elder, nickname: s.nickname,
      share: null, result: null, speaker: extra.written ? s.speaker : null, ...extra,
    };
    // A full phone must not cost anyone the story that was just made.
    const saved = await store.putStory(story).then(() => true, () => false);
    openLesson(story, 'grand', { fresh: true });
    if (!saved) announce(t('story.notSaved'));
  }
}

// ---------- the lesson (grandparent preview, child, sample) ----------

// The title's own picture, or the first page's.
const coverOf = (lesson) => lesson.cover || lesson.pages[0].picture;

function openLesson(story, mode, opts = {}) {
  const L = story.lesson;
  const T = story.translation;
  const steps = [{ type: 'cover' }, ...L.pages.map((p, i) => ({ type: 'page', i })), ...L.words.map((w, i) => ({ type: 'word', i })), ...L.questions.map((q, i) => ({ type: 'question', i })), { type: 'finish' }];
  // The four parts of a lesson, to jump between.
  const parts = [['story', 'quilt', ['cover', 'page']], ['words', 'words', ['word']], ['quiz', 'quiz', ['question']], ['stars', 'star', ['finish']]]
    .map(([id, iconName, types]) => ({ id, iconName, at: steps.flatMap((s, i) => (types.includes(s.type) ? [i] : [])) })).filter((p) => p.at.length);
  // A Maithili story is heard in Hindi: `voice` holds those words.
  const heardLang = story.voice ? 'hi-IN' : story.storyLang;
  const aloud = { page: (i) => (story.voice ? story.voice.pages[i] : L.pages[i].text), word: (i) => (story.voice ? story.voice.words[i] : L.words[i].word), ask: () => (story.voice ? story.voice.ask : L.ask) };
  // The voice somebody picked, and the feeling of this page.
  const how = (i) => ({ speaker: story.speaker, mood: i === undefined ? 'plain' : moodOf(L.pages[i].play) });
  const voiceNote = () => (story.voice ? el('p', { class: 'hint voice-note', text: t('voice.hindi') }) : null);
  const spoken = new Map();
  // Once the child has tapped Listen, turning a page reads the next one too,
  // until they tap Stop or leave the story pages. One element plays them all:
  // an iPhone lets it go on because a tap started it.
  const pageSounds = new Map();
  const voiceEl = opts.voiceEl || new Audio();
  let narrating = false;
  let carriedOn = false;
  let readPage = null;
  const ls = { at: opts.at || 0, heard: new Set(), answers: L.questions.map(() => ({ tries: 0, done: false, right: false })), told: false, fresh: opts.fresh };
  const elder = () => elderName(story.elder);
  const right = () => ls.answers.filter((a) => a.right).length;

  // ---- a story somebody sent plays by itself ----
  // One tap on Open starts it: each page is read, then turned, then the words
  // are said. It waits at each question, because only the child can answer,
  // and goes on after the answer. A touch or Pause stops it; Play goes on from
  // the same place. Nothing goes on to another story.
  const auto = { able: (mode === 'child' || mode === 'sample') && state.settings.autoplay !== false, on: false, timer: 0, turn: -1, lengths: null, told: false };
  auto.on = auto.able;
  const canPlay = () => ['cover', 'page', 'word'].includes(steps[ls.at].type);
  const readMs = (text) => Math.max(4000, [...text].length * 110); // time to read it without a voice
  let paintAuto = () => {};
  const wordSounds = new Map();
  if (auto.able && story.recording?.length) pieceLengths(story.recording).then((l) => { auto.lengths = l; }, () => {});

  function autoButton() {
    const b = button('', { kind: 'main', iconName: 'play', cls: 'nav-auto', onclick: () => (auto.on ? autoPause() : autoPlay()) });
    paintAuto = () => {
      const nani = steps[ls.at].type === 'cover' && story.recording?.length;
      b.querySelector('.btn-label').textContent = t(auto.on ? 'listen.pause' : nani ? 'lesson.listen' : 'listen.play', { elder: elder() });
      b.replaceChild(icon(auto.on ? 'pause' : 'play'), b.querySelector('.icon'));
    };
    paintAuto();
    return b;
  }
  function autoPause() {
    if (!auto.on) return;
    auto.on = false;
    clearTimeout(auto.timer);
    playMusic(false);
    if (player?.pause) { player.pause(); player.held = true; }
    paintAuto();
    notifyAudio();
  }
  function autoPlay() {
    auto.on = true;
    // This tap also lets an iPhone play the pages that follow.
    if (!voiceEl.src) { voiceEl.src = URL.createObjectURL(silence()); voiceEl.play().catch(() => {}); }
    if (player?.held && (player.kind === 'story' || player.kind === autoKind())) { player.held = false; player.resume(); }
    paintAuto();
    notifyAudio();
    autoStep();
  }
  const autoKind = () => { const s = steps[ls.at]; return `${s.type}-${s.i}`; };
  // Goes on after `ms`, unless the child has paused, turned the page or left.
  function autoNext(ms, then = () => go(1)) {
    const { at } = ls;
    const { body: here } = auto;
    clearTimeout(auto.timer);
    auto.timer = setTimeout(() => {
      if (!auto.on || ls.at !== at || !here.isConnected) return;
      if (document.hidden || document.querySelector('dialog[open]')) return autoPause();
      then();
    }, ms);
  }
  async function autoStep() {
    if (auto.able) playMusic(auto.on && canPlay());
    if (!auto.on) return;
    const { at } = ls;
    const s = steps[at];
    const { body: here } = auto;
    const still = () => auto.on && ls.at === at && here.isConnected;
    clearTimeout(auto.timer);
    if (s.type === 'cover' && story.recording?.length && player?.kind !== 'story') {
      auto.turn = -1;
      playAudio(story.recording, 'story', voiceEl).promise.then((ok) => { if (!ok && still()) autoPause(); });
    }
    if (player?.kind === 'story' && canPlay()) return follow();
    if (s.type === 'cover') return autoNext(3500);
    if (s.type !== 'page' && s.type !== 'word') return;
    if (player?.kind === autoKind()) return; // already being read
    const text = s.type === 'page' ? L.pages[s.i].text : L.words[s.i].word;
    const rest = s.type === 'page' ? 700 : 1100;
    // A page of a real recording has no voice of its own: time to read it.
    if (s.type === 'page' && !story.written && !L.pages[s.i].audio) return autoNext(readMs(text));
    try {
      const blob = await (s.type === 'page' ? pageSound(s.i) : wordSound(s.i));
      if (!still()) return;
      const p = playAudio([{ blob }], autoKind(), voiceEl, () => { if (still()) autoNext(rest); });
      if (s.type === 'word') ls.heard.add(s.i);
      if (!await p.promise) { if (still()) autoPause(); return; } // the phone wants a tap first
      // The next one is fetched while this one is heard, so there is no gap.
      const n = steps[at + 1];
      if (n.type === 'page') pageSound(n.i).catch(() => {});
      if (n.type === 'word') wordSound(n.i).catch(() => {});
    } catch (err) {
      if (!still()) return;
      // No voice just now: say so once, and go on with time to read.
      if (!auto.told) { auto.told = true; announce(errorLine(err.code)); }
      autoNext(readMs(text));
    }
  }
  // While the real recording plays, the pages turn with it. The app does not
  // know which words belong to which page, so each page gets a share of the
  // time that fits its length. A page is never turned back.
  function follow() {
    if (player?.kind !== 'story') { // it has just ended
      const s = steps[ls.at];
      return s.type === 'cover' || (s.type === 'page' && s.i === auto.turn) ? autoNext(900) : autoStep();
    }
    const { i, time } = player.at();
    const long = auto.lengths || story.recording.map(() => 25);
    const all = long.reduce((a, b) => a + b, 0);
    const now = long.slice(0, i).reduce((a, b) => a + b, 0) + time;
    const sizes = L.pages.map((p) => [...p.text].length);
    const letters = sizes.reduce((a, b) => a + b, 0);
    let share = 0;
    let want = 0;
    sizes.forEach((n, k) => { if (now >= share * all) want = k; share += n / letters; });
    if (now < 3) want = -1; // the cover is seen first
    if (want !== auto.turn) {
      auto.turn = want;
      if (want + 1 > ls.at) return go(want + 1 - ls.at);
    }
    autoNext(250, follow);
  }
  if (auto.able) {
    const away = () => { if (!auto.body?.isConnected) return document.removeEventListener('visibilitychange', away); if (document.hidden) autoPause(); };
    document.addEventListener('visibilitychange', away);
  }

  // A story the child made is read aloud page by page (see voice.js).
  let paintPlay = () => {};
  const handle = { kind: 'reader', stop: () => reader.stop() };
  const reader = mode !== 'made' ? null : createReader({
    count: L.pages.length,
    load: async (i) => api.base64ToBlob((await api.speak(aloud.page(i), heardLang, undefined, story.passes?.pages[i], how(i))).audio, 'audio/wav'),
    turn: (i) => { ls.at = i + 1; render(); main.querySelector('.btn-play')?.focus({ preventScroll: true }); },
    claim: () => { if (player !== handle) { stopAudio(); player = handle; } hush(); },
    changed: () => { paintPlay(); notifyAudio(); playMusic(['loading', 'playing'].includes(reader.state.status)); },
    failed: (err) => announce(errorLine(err.code)),
  });

  function playButton(i) {
    const b = button(t('listen.play'), { kind: 'main', iconName: 'play', cls: 'btn-play', onclick: () => { reader.toggle(i); narrating = ['loading', 'playing'].includes(reader.state.status); } });
    paintPlay = () => {
      if (!b.isConnected && b.dataset.ready) return;
      const { status, page: at } = reader.state;
      const on = at === i && (status === 'playing' || status === 'loading');
      b.querySelector('.btn-label').textContent = t(on ? 'listen.pause' : 'listen.play');
      b.replaceChild(icon(on ? 'pause' : 'play'), b.querySelector('.icon'));
      b.setAttribute('aria-busy', at === i && status === 'loading' ? 'true' : 'false');
    };
    paintPlay();
    b.dataset.ready = '1';
    return b;
  }

  // The picture of a page moves by itself for a moment, after a tap, and while
  // a voice reads. Its sound comes only from a tap, and never over a voice.
  const speaking = () => Boolean(player && !player.held && (player !== handle || reader.state.status === 'playing'));
  let paintStage = () => {};
  const onVoice = () => { if (paintStage() === false) audioSubs.delete(onVoice); };
  function stage(name, play) {
    const s = createStage(name, play, {
      label: t('play.tap'), speaking,
      onTap: ({ sound }, point) => { if (!player) placeSound(sound); sparkle(s.node, 12, point); },
    });
    paintStage = () => { if (s.node.isConnected) s.paint(); else return false; };
    audioSubs.add(onVoice);
    return s.node;
  }

  function render() {
    hush();
    const step = steps[ls.at];
    const root = screen(mode === 'grand' ? 'lesson' : 'child-lesson', { nav: false, rerender: render, keepAudio: true });
    const wrap = el('section', { class: `lesson lesson-${step.type}` });
    if (mode === 'grand' || opts.fromHome || opts.leave) closeButton(opts.leave || showHome);
    const top = el('div', { class: 'lesson-top' },
      el('p', { class: 'lesson-progress sr-only', text: t('lesson.progress', { n: ls.at + 1, total: steps.length }) }),
      sections());
    const body = el('div', { class: 'lesson-body' });
    wrap.append(top, body);
    auto.body = body;
    // A touch on the page pauses it. Real buttons and boxes keep their job.
    if (auto.able) body.addEventListener('click', (e) => {
      if (!auto.on || !canPlay() || e.target.closest('button:not(.stage), a, input, label')) return;
      e.stopPropagation();
      autoPause();
    }, true);
    if (mode === 'made') top.after(madeLabel());
    const nav = el('div', { class: 'lesson-nav' });
    const back = button(t('lesson.back'), { kind: 'soft', iconName: 'back', cls: 'nav-back', onclick: () => go(-1) });
    const next = button(t('lesson.next'), { kind: auto.able && canPlay() ? 'soft' : 'main', iconName: 'next', cls: 'nav-next', onclick: () => go(1) });
    if (ls.at === 0) back.hidden = true;
    if (step.type === 'finish') next.hidden = true;
    nav.append(back);
    // Whoever only wants a look at the sample can leave the words or the quiz.
    if (auto.able && canPlay()) {
      nav.classList.add('reel-nav');
      nav.append(autoButton());
    } else if (mode === 'sample' && (step.type === 'word' || step.type === 'question')) {
      const to = steps.findIndex((s, i) => i > ls.at && s.type !== step.type);
      nav.append(button(t('sample.skip'), { kind: 'quiet', cls: 'nav-skip', 'aria-label': t(step.type === 'word' ? 'sample.skipWords' : 'sample.skipQuiz'), onclick: () => go(to - ls.at) }));
    }
    nav.append(next);

    if (step.type === 'cover') cover(body);
    if (step.type === 'page') page(body, step.i);
    if (step.type === 'word') word(body, step.i);
    if (step.type === 'question') question(body, step.i, next);
    if (step.type === 'finish') finish(body);

    // A small nudge for a child who has just opened the story.
    if (step.type === 'cover' && mode !== 'grand' && mode !== 'made' && !auto.on) next.classList.add('nudge');

    root.append(wrap, nav);
    focusHeading();
    if (mode === 'grand') autoTour('lesson');
    autoStep();
  }

  // Story, Words, Quiz, Stars: shows where we are, and a tap goes there. The
  // quiz opens at the first open question, the stars once all are answered.
  function sections() {
    const open = ls.answers.findIndex((a) => !a.done);
    return el('nav', { class: 'sections', 'aria-label': t('parts.label') }, parts.map((p) => {
      const now = p.at.includes(ls.at);
      const done = p.at.filter((i) => i <= ls.at).length / p.at.length;
      const to = p.id === 'quiz' && open > 0 ? p.at[open] : p.at[0];
      const b = el('button', { type: 'button', class: 'section', 'aria-current': now ? 'step' : null, disabled: p.id === 'stars' && open >= 0 && mode !== 'sample', onclick: () => { if (!now) go(to - ls.at); } },
        icon(p.iconName), el('span', { class: 'section-name', text: t(`parts.${p.id}`) }),
        el('span', { class: 'section-bar', 'aria-hidden': 'true' }, el('span', { style: `width:${done * 100}%` })));
      return b;
    }));
  }

  function go(d) {
    const n = ls.at + d;
    if (n < 0 || n >= steps.length) return;
    // Turning a page by hand while the whole story plays goes on from there.
    const toPage = steps[n].type === 'page';
    const whole = reader && reader.state.whole && toPage;
    const readOn = toPage && narrating && !whole;
    if (!toPage) narrating = false;
    if (reader && !whole) reader.stop();
    if (/^(page|word)/.test(player?.kind)) stopAudio(); // never the old page over the new one
    ls.at = n;
    readPage = null;
    render();
    if (whole) reader.start(steps[n].i, true);
    else if (readOn && reader) reader.start(steps[n].i, false);
    else if (readOn && readPage) {
      carriedOn = true;
      // A short pause for the page to land. Someone who only leafs through
      // does not fetch the voice of every page.
      const read = readPage;
      setTimeout(() => { if (readPage === read && narrating) read(); }, 350);
    }
    main.querySelector('.lesson')?.classList.add(d > 0 ? 'turn-next' : 'turn-back');
    if (player || readOn || (auto.on && canPlay())) return; // a voice is speaking: no sounds over it
    if (steps[n].type !== 'finish' || !right()) return chime('page');
    chime('finish');
    confetti();
    setTimeout(() => sparkle(main.querySelector('.star-row.big'), 14), 500);
  }

  function textBlock(text, trans, cls = 'story-text') {
    return [el('p', { class: cls, lang: tag(story.storyLang), text }), trans && trans !== text ? el('p', { class: 'trans-text', lang: tag(story.childLang), text: trans }) : null];
  }

  const spell = ([text, ...more], line) => [text, line, ...more];

  function hearButton() {
    if (auto.able || !story.recording || !story.recording.length) return null;
    const b = button(t('lesson.listen', { elder: elder() }), { kind: 'soft', iconName: 'play', cls: 'btn-wide btn-hear' });
    const playing = () => Boolean(player && player.kind === 'story');
    const update = () => {
      if (!b.isConnected && b.dataset.ready) { audioSubs.delete(update); return; }
      const on = playing();
      b.querySelector('.btn-label').textContent = on ? t('lesson.stopListen') : t('lesson.listen', { elder: elder() });
      b.replaceChild(icon(on ? 'stop' : 'play'), b.querySelector('.icon'));
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    };
    b.addEventListener('click', () => { narrating = false; if (playing()) stopAudio(); else playAudio(story.recording, 'story'); });
    audioSubs.add(update);
    update();
    b.dataset.ready = '1';
    return b;
  }

  // The story in English letters too, for a child who speaks the language but
  // cannot read its script yet. Asked for page by page, only while it is on.
  // A Maithili story has none: Sarvam's transliteration does not offer it.
  const canSpell = state.making && story.storyLang !== 'en-IN' && story.storyLang !== 'mai-IN';
  const spelled = new Map();
  function lettersChoice() {
    if (!canSpell) return null;
    const box = el('input', { type: 'checkbox', name: 'letters', checked: state.letters === true, onchange: () => { state.letters = box.checked; if (auto.on && player?.kind !== 'story') autoNext(1500); } });
    return el('label', { class: 'choice letters-choice' }, box, el('span', { text: t('letters.show') }));
  }
  // Off stays off, for every story on this phone.
  function musicChoice() {
    if (!auto.able && mode !== 'made') return null;
    const box = el('input', { type: 'checkbox', name: 'music', checked: state.settings.music !== false, onchange: () => {
      state.settings = store.saveSettings({ music: box.checked });
      playMusic(auto.on);
      if (auto.on && player?.kind !== 'story') autoNext(1500);
    } });
    return el('label', { class: 'choice letters-choice' }, box, el('span', { text: t('music.on') }));
  }
  function lettersLine(text, pass) {
    if (!canSpell || !state.letters) return null;
    const line = el('p', { class: 'letters-text', lang: `${tag(story.storyLang)}-Latn`, text: '…' });
    if (!spelled.has(text)) spelled.set(text, api.inLetters(text, story.storyLang, pass));
    spelled.get(text).then(({ letters }) => { line.textContent = letters; }, () => {
      spelled.delete(text); // can be tried again
      if (line.isConnected) announce(t('letters.fail'));
      line.remove();
    }).finally(fitBar);
    return line;
  }

  function cover(body) {
    put(body, stage(coverOf(L), L.pages.find((p) => p.picture === coverOf(L))?.play),
      el('h1', { class: 'lesson-title', lang: tag(story.storyLang), text: L.title }),
      T && T.title !== L.title ? el('p', { class: 'trans-text', lang: tag(story.childLang), text: T.title }) : null,
      story.written && mode !== 'made' ? (story.copy ? copyLabel(story.elder) : story.letter ? letterLabel(story.elder) : writtenLabel(story.ready)) : null,
      lettersChoice(), musicChoice());
    if (mode === 'made') {
      if (story.ready) body.append(el('p', { class: 'lead', text: t('made.ready') }));
      body.append(button(t('listen.whole'), { kind: 'main', iconName: 'play', cls: 'btn-wide btn-whole', onclick: () => { ls.at = 1; render(); reader.start(0, true); main.querySelector('.btn-play')?.focus({ preventScroll: true }); } }));
      return;
    }
    if (mode === 'grand' && ls.fresh) body.append(el('p', { class: 'lead ready', text: t(story.ready ? 'ready.note' : story.instead ? 'story.instead' : 'lesson.ready') }));
    const actions = el('div', { class: 'stack' });
    if (mode === 'grand' && story.result) {
      const idea = nextIdea(story);
      body.append(el('div', { class: 'idea-card' }, el('h2', {}, icon('sun'), el('span', { text: t('idea.label') })), el('p', { lang: tag(idea.lang), text: idea.text }),
        button(t('idea.tell'), { kind: 'soft', iconName: 'mic', onclick: () => showRecord({ idea }) })));
    }
    if (mode === 'grand') {
      if (state.sharing) actions.append(sendButton(story));
      { const hear = hearButton(); if (hear) actions.append(hear); }
      if (story.share) actions.append(button(t('share.stop'), { kind: 'quiet', iconName: 'unlink', onclick: () => stopSharing(story, render) }));
      // Before it is sent, another voice can still be picked.
      if (story.written && !story.copy && !story.share && state.making) actions.append(voicePicker({
        id: 'l-speaker', value: story.speaker, hear: hearVoice(() => heardLang, () => story.elder),
        onPick: (speaker) => { story.speaker = speaker; stopAudio(); pageSounds.clear(); wordSounds.clear(); store.putStory(story).catch(() => announce(t('story.notSaved'))); },
      }).node);
      actions.append(button(t('story.delete'), { kind: 'quiet', iconName: 'trash', onclick: () => removeStory(story) }));
    } else {
      { const hear = hearButton(); if (hear) actions.append(hear); }
    }
    body.append(actions);
  }

  function page(body, i) {
    put(body, stage(L.pages[i].picture, L.pages[i].play),
      el('h1', { class: 'sr-only', text: t('lesson.page', { n: i + 1, total: L.pages.length }) }),
      ...spell(textBlock(L.pages[i].text, T && T.pages[i].text), lettersLine(L.pages[i].text, story.passes?.pages[i])),
      mode === 'made' ? playButton(i) : auto.able ? null : story.written || L.pages[i].audio ? readAloudButton(i) : null,
      story.written ? voiceNote() : null);
  }

  // Written stories have no recording: Bulbul reads each page in the voice
  // picked for the elder. Each page is fetched once and kept for this visit.
  // The sample's pages ship with the app (`file`), so they need no Sarvam key.
  // A copy of the grandparent's voice (`copy`) always says that it is one.
  function readAloudButton(i) {
    const kind = `page-${i}`;
    const { audio: file } = L.pages[i];
    const label = story.copy ? 'copy.listen' : file ? 'sample.listen' : 'lesson.readAloud';
    const b = button(t(label, { elder: elder() }), { kind: 'soft', iconName: 'speaker', cls: 'btn-wide btn-read' });
    const playing = () => Boolean(player && player.kind === kind);
    const update = () => {
      if (!b.isConnected && b.dataset.ready) { audioSubs.delete(update); return; }
      const on = playing();
      b.querySelector('.btn-label').textContent = on ? t('lesson.stopListen') : t(label, { elder: elder() });
      b.replaceChild(icon(on ? 'stop' : 'speaker'), b.querySelector('.icon'));
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    };
    readPage = async () => {
      b.setAttribute('aria-busy', 'true');
      try {
        const blob = await pageSound(i);
        if (!b.isConnected || !narrating) return;
        playAudio([{ blob }], kind, voiceEl);
        // Someone who listens from page to page gets the next one without a wait.
        if (carriedOn && i + 1 < L.pages.length) pageSound(i + 1).catch(() => {});
      } catch (err) {
        narrating = false;
        if (b.isConnected) announce(errorLine(err.code));
      } finally { b.removeAttribute('aria-busy'); }
    };
    b.addEventListener('click', () => {
      if (playing()) { narrating = false; return stopAudio(); }
      if (b.getAttribute('aria-busy') === 'true') return;
      if (!voiceEl.src) { voiceEl.src = URL.createObjectURL(silence()); voiceEl.play().catch(() => {}); }
      narrating = true;
      carriedOn = false;
      readPage();
    });
    audioSubs.add(update);
    update();
    b.dataset.ready = '1';
    return b;
  }

  // The sound of a page, fetched once.
  function pageSound(i) {
    if (!pageSounds.has(i)) {
      const { audio: file } = L.pages[i];
      const copy = story.copy?.pages[i].blob;
      const p = copy ? Promise.resolve(copy) : file ? api.soundFile(file)
        : api.speak(aloud.page(i), heardLang, story.elder, story.passes?.pages[i], how(i)).then((r) => api.base64ToBlob(r.audio, 'audio/wav'));
      p.catch(() => pageSounds.delete(i)); // a failed page can be tried again
      pageSounds.set(i, p);
    }
    return pageSounds.get(i);
  }

  function wordSound(i) {
    if (!wordSounds.has(i)) {
      const w = L.words[i];
      // The sample brings its own sound files, so it needs no Sarvam key.
      const p = w.audio ? api.soundFile(w.audio)
        : api.speak(aloud.word(i), heardLang, story.elder, story.passes?.words[i], { speaker: story.speaker, mood: 'word' }).then((r) => api.base64ToBlob(r.audio, 'audio/wav'));
      p.catch(() => wordSounds.delete(i));
      wordSounds.set(i, p);
    }
    return wordSounds.get(i);
  }

  function word(body, i) {
    const w = L.words[i];
    const heard = ls.heard.has(i);
    const hear = button(heard ? t('lesson.heard') : t('lesson.hearIt'), { kind: 'soft', iconName: heard ? 'check' : 'speaker', cls: 'btn-wide btn-word' });
    hear.addEventListener('click', async () => {
      hear.disabled = true;
      clearTimeout(auto.timer);
      try {
        const blob = await wordSound(i);
        if (!hear.isConnected) return;
        playAudio([{ blob }], 'word', undefined, () => { if (auto.on && hear.isConnected) autoNext(1100); });
        ls.heard.add(i);
        hear.replaceChildren(icon('check'), el('span', { class: 'btn-label', text: t('lesson.heard') }));
      } catch (err) {
        announce(errorLine(err.code));
      } finally { hear.disabled = false; }
    });
    const pic = wordPicture(L, i);
    // A tap anywhere on the card says the word too. "Hear it" is the button
    // for keyboards and screen readers.
    put(body, el('p', { class: 'eyebrow', text: t('lesson.newWord') }),
      el('div', { class: 'word-patch', onclick: (e) => { const card = e.currentTarget; card.classList.remove('hey'); void card.offsetWidth; card.classList.add('hey'); if (!hear.disabled) hear.click(); } }, pic ? lively(el('div', { class: 'word-pic' }, picture(pic))) : null, el('h1', { class: 'word', lang: tag(story.storyLang), text: w.word }), lettersLine(w.word, story.passes?.words[i]),
        w.meaning ? el('p', { class: 'word-meaning', lang: tag(story.childLang), text: w.meaning }) : null),
      hear, voiceNote());
  }

  function question(body, i, next) {
    const q = L.questions[i];
    const tq = T && T.questions[i];
    const a = ls.answers[i];
    const stars = el('div', { class: 'star-row', 'aria-hidden': 'true' }, L.questions.map((_, k) => el('span', { class: `star ${ls.answers[k].right ? 'got' : ''}` }, icon('star'))));
    const msg = el('p', { class: 'answer-msg', role: 'status', 'aria-live': 'polite' });
    const list = el('div', { class: 'answers', role: 'group', 'aria-label': q.q });
    next.disabled = !a.done;
    let stopSaying = () => {};
    const buttons = q.choices.map((c, k) => {
      const b = el('button', { type: 'button', class: 'answer', lang: tag(story.storyLang) },
        el('span', { class: 'answer-text', text: c }),
        tq && tq.choices[k] !== c ? el('span', { class: 'answer-trans', lang: tag(story.childLang), text: tq.choices[k] }) : null);
      b.addEventListener('click', () => { stopSaying(); pick(k); }); // a tap always wins
      return b;
    });
    list.append(...buttons);
    const paint = () => {
      buttons.forEach((b, k) => {
        b.classList.toggle('right', a.done && k === q.answer);
        if (a.done) b.disabled = k !== q.answer;
        if (a.done && k === q.answer && !b.querySelector('.icon')) b.prepend(icon('check'));
      });
    };
    function pick(k) {
      if (a.done) return;
      if (buttons[k].disabled) { msg.textContent = t('lesson.wrong'); return; } // said again, not a second try
      if (k === q.answer) {
        a.done = true;
        a.right = true;
        msg.textContent = t('lesson.right');
        const star = stars.children[i];
        star.classList.add('got', 'stitch-in');
        stars.setAttribute('aria-hidden', 'true');
        if (!player) chime('star');
        sparkle(star);
        buttons[k].classList.add('hooray');
      } else {
        a.tries += 1;
        buttons[k].disabled = true;
        buttons[k].classList.add('tried');
        if (!player) chime('retry');
        if (a.tries >= 2) { a.done = true; msg.textContent = t('lesson.reveal', { answer: q.choices[q.answer] }); }
        else msg.textContent = t('lesson.wrong');
      }
      paint();
      if (a.done) { main.querySelector('.sections')?.replaceWith(sections()); body.querySelector('.say')?.remove(); next.disabled = false; next.focus({ preventScroll: true }); if (auto.on) autoNext(a.right ? 2200 : 4000); }
      msg.scrollIntoView({ block: 'nearest' }); // the answer to a tap is always seen
    }
    paint();
    if (a.done) msg.textContent = a.right ? t('lesson.right') : t('lesson.reveal', { answer: q.choices[q.answer] });
    put(body, el('div', { class: 'quiz-head' }, el('p', { class: 'eyebrow', text: t('lesson.question', { n: i + 1, total: L.questions.length }) }), stars),
      el('h1', { class: 'question', lang: tag(story.storyLang), text: q.q }),
      tq && tq.q !== q.q ? el('p', { class: 'trans-text', lang: tag(story.childLang), text: tq.q }) : null,
      list, msg);
    // In the sample too, if there is a key: each try is a Sarvam call.
    if ((mode === 'child' || (mode === 'sample' && state.making)) && !ls.sayOff && !a.done && canRecord()) { const say = sayButton(q, tq, pick, msg); stopSaying = say.quit; body.append(say.b); }
  }

  // The child can say the answer. The voice goes to speech-to-text and is then
  // thrown away: it is never stored or sent anywhere else.
  function sayButton(q, tq, pick, msg) {
    const b = button(t('lesson.sayIt'), { kind: 'soft', iconName: 'mic', cls: 'say' });
    const label = (key) => { b.querySelector('.btn-label').textContent = t(key); };
    const choices = q.choices.map((c, i) => [c, tq?.choices[i]]);
    let rec = null;
    let turn = 0; // goes up when the child taps an answer, so a late voice is dropped
    const ready = () => { b.disabled = false; b.classList.remove('hearing'); label('lesson.sayIt'); };
    const quit = () => { turn += 1; rec?.cancel(); rec = null; ready(); };
    const end = async () => {
      if (!rec) return;
      const r = rec;
      const mine = turn;
      rec = null;
      b.disabled = true;
      b.classList.remove('hearing');
      label('lesson.sayChecking');
      msg.textContent = t('lesson.sayChecking');
      const out = await r.stop();
      if (b.isConnected && mine === turn) hear(out, mine);
    };
    b.addEventListener('click', async () => {
      if (rec) return end();
      if (!navigator.onLine) { msg.textContent = t('lesson.sayOffline'); return; }
      const mine = turn;
      // Nothing may play into the microphone, not even Nani.
      stopAudio();
      hush();
      music.rest();
      b.disabled = true;
      const done = createEar();
      try {
        const started = await startRecording({ maxMs: 10000, onAutoStop: end, onLevel: (level) => {
          if (!b.isConnected) { rec?.cancel(); rec = null; return; } // the page was turned
          b.style.setProperty('--level', level.toFixed(2));
          const over = done(level);
          // The child sees that the microphone works.
          if (rec && done.hears()) { const line = t('lesson.sayHears'); if (msg.textContent !== line) msg.textContent = line; }
          if (over) end();
        } });
        // They tapped an answer, or turned the page, while the phone was asking.
        if (mine !== turn || !b.isConnected) return started.cancel();
        rec = started;
        msg.textContent = t('lesson.sayListening');
        label('lesson.sayStop');
        b.classList.add('hearing');
      } catch { if (mine === turn) msg.textContent = t('lesson.sayNoMic'); }
      b.disabled = false;
    });
    async function hear(out, mine) {
      let k = null;
      let line = t('lesson.sayQuiet');
      try {
        // First in the language of the story, then in the child's own.
        const { storyLang, childLang } = story;
        for (const lang of [...new Set([storyLang, tq ? childLang : storyLang])]) {
          const hints = choices.map((c) => (lang === storyLang ? c[0] : c[1]) || c[0]);
          if (!out.pieces.length) break; // stopped before there was any sound
          const said = await api.transcribe(out.pieces.slice(0, 1), 'answer', { lang, hints, ...(mode === 'sample' ? { sample: true } : {}) }).catch((err) => { if (['no_speech', 'bad_audio'].includes(err.code)) return null; throw err; });
          if (!said || mine !== turn) break; // silence is silence in any language
          line = t('lesson.sayUnsure');
          k = whichAnswer(choices, said.transcript);
          if (k !== null) break;
        }
      } catch (err) {
        // Today's calls are used up: the button goes, tapping still works.
        if (['daily_limit', 'no_credits', 'no_key'].includes(err.code)) { ls.sayOff = true; line = t('lesson.sayRest'); }
        else line = t({ offline: 'lesson.sayOffline', slow_down: 'lesson.sayWait' }[err.code] || 'lesson.sayMiss');
      }
      if (!b.isConnected || mine !== turn) return;
      if (ls.sayOff) { msg.textContent = line; return b.remove(); }
      if (k !== null) pick(k); else msg.textContent = line;
      ready();
      msg.scrollIntoView({ block: 'nearest' });
    }
    return { b, quit };
  }

  // One question to ask on a call, read aloud in the plain computer voice.
  function callCard() {
    const card = el('section', { class: 'call-card', 'aria-label': t('call.button', { elder: elder() }) },
      el('h2', { text: t('call.ask', { elder: elder() }) }));
    if (L.ask) {
      put(card, ...textBlock(L.ask, T && T.ask, 'call-question'));
      if (story.passes?.ask || L.askAudio) {
        const hear = button(t('call.hear'), { kind: 'soft', iconName: 'speaker' });
        hear.addEventListener('click', async () => {
          hear.disabled = true;
          try {
            if (!spoken.has('ask')) spoken.set('ask', L.askAudio ? await api.soundFile(L.askAudio) : api.base64ToBlob((await api.speak(aloud.ask(), heardLang, undefined, story.passes.ask)).audio, 'audio/wav'));
            if (hear.isConnected) playAudio([{ blob: spoken.get('ask') }], 'ask');
          } catch (err) {
            announce(errorLine(err.code));
          } finally { hear.disabled = false; }
        });
        put(card, hear, voiceNote());
      }
    } else card.append(el('p', { class: 'call-question', text: t('call.default') }));
    card.append(mode === 'sample' ? demoCallButton(story.elder, 'call.button') : callButton(story.elder, 'call.button'));
    return card;
  }

  function finish(body) {
    const quilt = el('div', { class: 'mini-quilt', role: 'img', 'aria-label': t('finish.patch') });
    const around = PICTURE_NAMES.filter((p) => p !== coverOf(L)).slice(0, 8);
    for (let k = 0; k < 9; k++) {
      const cell = el('span', { class: `mq mq-${k}` });
      if (k === 4) { cell.classList.add('mq-new'); cell.append(picture(coverOf(L))); if (!reducedMotion()) cell.classList.add('stitch-in'); }
      else cell.append(picture(around[k > 4 ? k - 1 : k]));
      quilt.append(cell);
    }
    const n = right();
    const total = L.questions.length;
    const stars = el('div', { class: 'star-row big', role: 'img', 'aria-label': t('finish.stars', { n, total }) },
      L.questions.map((_, k) => el('span', { class: `star ${k < n ? 'got stitch-in' : ''}`, style: `animation-delay:${200 + k * 120}ms` }, icon('star'))));
    body.append(quilt, el('h1', { text: t('finish.title') }), stars, el('p', { class: 'lead', text: ls.answers.some((a) => a.done) ? t('finish.stars', { n, total }) : t('finish.open') }));
    const actions = el('div', { class: 'stack' });
    if (mode === 'child') {
      body.append(callCard());
      const msg = el('p', { class: 'answer-msg', role: 'status', 'aria-live': 'polite' });
      if (ls.told) msg.textContent = t('finish.told', { elder: elder() });
      else {
        const tell = button(t('finish.tell', { elder: elder() }), { kind: 'soft', iconName: 'send', cls: 'btn-wide' });
        tell.addEventListener('click', async () => {
          tell.disabled = true;
          tell.querySelector('.btn-label').textContent = t('finish.sending');
          try {
            // Only counts. Never the child's voice or spoken words.
            await api.sendResult(opts.shareId, { heard: ls.heard.size, right: n, total });
            ls.told = true;
            tell.remove();
            msg.textContent = t('finish.told', { elder: elder() });
          } catch (err) {
            tell.disabled = false;
            tell.querySelector('.btn-label').textContent = t('finish.tell', { elder: elder() });
            msg.textContent = err.code === 'not_found' ? t('gift.gone') : t('finish.sendFail');
          }
        });
        actions.append(tell);
      }
      actions.append(msg);
      if (state.making && story.makeStory !== false) actions.append(maker.makeButton({ storyLang: story.storyLang, childLang: story.childLang, shareId: opts.shareId, elder: story.elder, back: render, backLabel: 'maker.backStory' }));
      actions.append(videosButton(render));
    } else if (mode === 'made') {
      if (opts.callElder) actions.append(callButton(opts.callElder, 'call.tellStory'));
      actions.append(button(t('maker.another'), { kind: 'soft', iconName: 'star', cls: 'btn-wide', onclick: opts.another }),
        button(t(opts.leaveLabel), { kind: 'soft', iconName: 'back', onclick: opts.leave }));
    } else if (mode === 'sample') {
      body.append(callCard());
      actions.append(el('p', { class: 'lead', text: t(opts.fromHome ? 'finish.sampleHome' : 'finish.sample') }));
      if (state.making) actions.append(maker.makeButton({ storyLang: story.storyLang, childLang: story.childLang, elder: opts.fromHome ? null : story.elder, back: render, backLabel: 'maker.backStory' }));
      if (opts.fromHome) {
        actions.append(button(t('home.tell'), { kind: 'main', iconName: 'mic', onclick: showRecord }),
          button(t('action.home'), { kind: 'soft', iconName: 'quilt', onclick: showHome }));
      }
    } else {
      if (state.sharing) actions.append(sendButton(story));
      actions.append(button(t('action.home'), { kind: 'soft', iconName: 'quilt', onclick: showHome }));
    }
    actions.append(button(t('finish.again'), { kind: 'quiet', iconName: 'back', onclick: () => { ls.at = 0; render(); } }));
    body.append(actions);
  }

  render();
}

// ---------- send to child ----------

function shareLink(id) { return `${location.origin}/s/${id}`; }

function sendButton(story) {
  const b = button(t('send.button'), { kind: 'main', iconName: 'send', cls: 'btn-wide btn-send' });
  b.addEventListener('click', () => openSend(story));
  return b;
}

function openSend(story) {
  const live = story.share && new Date(story.share.expiresAt).getTime() > Date.now();
  openDialog({
    title: t('send.title'),
    build(body, d) {
      body.append(el('div', { class: 'send-story' },
        el('span', { class: 'send-pic' }, picture(story.lesson.pages[0].picture)),
        el('p', { class: 'send-title', lang: tag(story.storyLang), text: story.lesson.title })));
      const area = el('div', { class: 'send-area' });
      body.append(area);
      // A name set in Family after this story was made still counts.
      if (!live && !story.nickname) story.nickname = state.settings.nickname;
      if (live) ready(); else if (story.copy && !story.copyHeard) listenFirst(); else begin();

      function begin() { if (!story.nickname && !state.settings.nameAsked) askName(); else consent(); }

      // Nobody sends a copy of their voice without having heard it.
      function listenFirst() {
        const ok = button(t('copy.ok'), { kind: 'main', onclick: async () => { story.copyHeard = true; stopAudio(); await store.putStory(story).catch(() => {}); begin(); area.querySelector('button').focus(); } });
        ok.disabled = true;
        const play = button(t('copy.play'), { kind: 'soft', iconName: 'play', onclick: () => {
          stopAudio();
          const p = playPieces(story.copy.pages, { onEnd: () => { if (player === p) { player = null; ok.disabled = false; play.disabled = false; ok.focus(); } } });
          player = p;
          play.disabled = true;
        } });
        const no = button(t('copy.no'), { kind: 'quiet', onclick: async () => { stopAudio(); story.copy = null; await store.putStory(story).catch(() => {}); begin(); area.querySelector('button').focus(); } });
        area.replaceChildren(el('p', { class: 'sheet-text', text: t('copy.check') }), el('div', { class: 'stack' }, play, ok, no));
      }

      // Asked once, before the first send, if Family has no name yet.
      function askName() {
        const input = el('input', { id: 'send-name', type: 'text', maxlength: '24', autocomplete: 'off', 'aria-describedby': 'send-name-hint send-name-err' });
        const err = el('p', { id: 'send-name-err', class: 'send-error', role: 'alert' });
        const next = (nickname) => {
          story.nickname = nickname;
          state.settings = store.saveSettings(nickname ? { nickname, nameAsked: true } : { nameAsked: true });
          consent();
          area.querySelector('button').focus();
        };
        const form = el('form', { class: 'stack', novalidate: true },
          el('div', { class: 'field' }, el('label', { for: 'send-name', text: t('family.child') }), input, el('p', { id: 'send-name-hint', class: 'hint', text: t('family.childHint') }), err),
          button(t('send.nameNext'), { kind: 'main' }),
          button(t('send.nameSkip'), { kind: 'quiet', onclick: () => next('') }));
        form.querySelector('.btn-main').setAttribute('type', 'submit');
        form.addEventListener('submit', (e) => {
          e.preventDefault();
          const name = input.value.trim().slice(0, 24);
          if (!name) { err.textContent = t('send.nameNeed'); input.focus(); return; }
          next(name);
        });
        area.replaceChildren(el('p', { class: 'sheet-text', text: t('send.nameTitle') }), form);
      }

      function consent() {
        const err = el('p', { class: 'send-error', role: 'alert' });
        const send = button(t('send.send'), { kind: 'main', iconName: 'send' });
        const cancel = button(t('send.cancel'), { kind: 'soft', onclick: () => d.close() });
        send.addEventListener('click', async () => {
          send.disabled = true;
          cancel.disabled = true;
          send.querySelector('.btn-label').textContent = t('send.sending');
          err.textContent = '';
          try {
            const out = await api.createShare(story, state.settings.makeStory !== false);
            story.share = { id: out.id, ownerKey: out.ownerKey, expiresAt: out.expiresAt };
            story.result = null;
            await store.putStory(story).catch(() => {}); // sent all the same
            ready(true);
          } catch (e) {
            err.textContent = e.code === 'audio_too_big' || e.code === 'too_big' ? t('send.tooBig')
              : e.code === 'not_approved' ? t('err.oldStoryHelp')
              : e.code === 'share_unavailable' || e.code === 'sharing_off' || e.code === 'slow_down' ? t('send.unavailable') : t('send.fail');
            send.disabled = false;
            cancel.disabled = false;
            send.querySelector('.btn-label').textContent = t('send.send');
          }
        });
        area.replaceChildren(el('p', { class: 'sheet-text consent', text: t(story.copy ? 'send.consentCopy' : story.written ? 'send.consentWritten' : 'send.consent') }), el('div', { class: 'stack' }, send, cancel), err);
      }

      function ready(focus) {
        const link = shareLink(story.share.id);
        const name = story.nickname;
        const text = name ? t('send.message', { elder: elderName(story.elder), name, link }) : t('send.messageNoName', { elder: elderName(story.elder), link });
        const wa = el('a', { class: 'btn btn-main', href: `https://wa.me/?text=${encodeURIComponent(text)}`, target: '_blank', rel: 'noopener noreferrer' },
          icon('chat'), el('span', { class: 'btn-label', text: t('send.whatsapp') }));
        const linkInput = el('input', { id: 'share-link', class: 'link-box', type: 'text', readonly: true, value: link, 'aria-label': t('send.link') });
        const msg = el('p', { class: 'send-error', role: 'status', 'aria-live': 'polite' });
        const copy = button(t('send.copy'), { kind: 'soft', iconName: 'copy' });
        copy.addEventListener('click', async () => {
          let ok = false;
          try { await navigator.clipboard.writeText(link); ok = true; } catch {
            linkInput.select();
            try { ok = document.execCommand('copy'); } catch { ok = false; }
          }
          if (!ok) { msg.className = 'send-error'; msg.textContent = t('send.copyFail'); return; }
          copy.querySelector('.btn-label').textContent = t('send.copied');
          copy.replaceChild(icon('check'), copy.querySelector('.icon'));
          // Said to screen readers inside the dialog; the button shows it.
          msg.className = 'send-error sr-only';
          msg.textContent = t('send.copied');
          setTimeout(() => {
            if (!copy.isConnected) return;
            copy.querySelector('.btn-label').textContent = t('send.copy');
            copy.replaceChild(icon('copy'), copy.querySelector('.icon'));
            msg.textContent = '';
          }, 2000);
        });
        // The phone's own share menu: any app the family uses.
        const more = !navigator.share ? null : button(t('send.more'), { kind: 'soft', iconName: 'send', onclick: async () => {
          try { await navigator.share({ text }); } catch (e) {
            if (e.name !== 'AbortError') { msg.className = 'send-error'; msg.textContent = t('send.moreFail'); }
          }
        } });
        area.replaceChildren(
          el('p', { class: 'sheet-text', text: name ? t('send.readyFor', { name }) : t('send.ready') }),
          el('div', { class: 'stack' }, wa, more, copy),
          linkInput,
          el('p', { class: 'hint', text: t('send.private') }),
          el('p', { class: 'hint', text: t('send.until', { date: formatDate(story.share.expiresAt) }) }),
          msg,
          button(t('send.done'), { kind: 'quiet', onclick: () => d.close() }));
        if (focus) wa.focus();
      }
    },
    // Redraw (the status may have changed), then give focus back to the
    // Send button that opened the dialog.
    onClose: () => {
      if (story.copy) stopAudio();
      if (state.rerender) state.rerender();
      const again = main.querySelector('.btn-send');
      if (again) again.focus();
    },
  });
}

async function stopSharing(story, after) {
  const yes = await confirmDialog({ title: t('share.stop'), text: t('share.stopConfirm'), yes: t('share.stopYes'), no: t('send.cancel') });
  if (!yes) return;
  try {
    await api.stopShare(story.share.id, story.share.ownerKey);
  } catch (err) {
    if (err.status !== 404 && err.status !== 403) { announce(t('share.stopFail')); return; }
  }
  story.share = null;
  await store.putStory(story);
  after();
  announce(t('share.stopped'));
}

async function removeStory(story) {
  const yes = await confirmDialog({
    title: t('story.delete'),
    text: story.share ? `${t('story.deleteConfirm')} ${t('story.deleteShared')}` : t('story.deleteConfirm'),
    yes: t('story.deleteYes'), no: t('send.cancel'),
  });
  if (!yes) return;
  if (story.share) {
    try {
      await api.stopShare(story.share.id, story.share.ownerKey);
    } catch (err) {
      // Gone already is fine. Anything else: keep the story and say so.
      if (err.status !== 404 && err.status !== 403) {
        return messageScreen({ name: 'lesson', iconName: 'unlink', title: 'story.deleteFail', actionLabel: 'action.tryAgain', action: () => removeStory(story), secondLabel: 'action.home', second: showHome });
      }
    }
  }
  await store.deleteStory(story.id);
  showHome();
  announce(t('story.deleted'));
}

// ---------- child's phone: the gift ----------

async function openGift(id) {
  state.mode = 'child';
  const load = () => {
    const root = screen('gift', { nav: false, rerender: load });
    root.append(el('section', { class: 'message quiet-load' }, el('div', { class: 'gift-patch closed small' }), el('p', { class: 'lead', text: t('gift.loading') })));
  };
  load();
  loadConfig();
  let data;
  try {
    data = await api.openShare(id);
  } catch (err) {
    if (err.code === 'offline') return messageScreen({ name: 'gift', iconName: 'wifi', title: 'gift.offline', help: 'gift.offlineHelp', actionLabel: 'action.tryAgain', action: () => openGift(id) });
    if (err.code === 'not_found') return messageScreen({ name: 'gift', art: 'moon', title: 'gift.gone', help: 'gift.goneHelp', actionLabel: 'gift.sample', action: () => openSample(), ...await madeHere(id) });
    return messageScreen({ name: 'gift', iconName: 'dot', title: 'err.failed', help: 'err.failedHelp', actionLabel: 'action.tryAgain', action: () => openGift(id), secondLabel: 'gift.sample', second: () => openSample() });
  }
  const story = {
    lesson: data.lesson, translation: data.translation, voice: data.voice || null, storyLang: data.storyLang, childLang: data.childLang,
    elder: data.elder, nickname: data.nickname, written: data.written === true, ready: data.ready === true, speaker: data.speaker || null, letter: data.letter === true, passes: data.passes, makeStory: data.makeStory !== false,
    copy: data.copy?.length ? { pages: data.copy.map((p) => ({ mime: p.mime, blob: api.base64ToBlob(p.data, p.mime) })) } : null,
    recording: data.recording.map((p) => ({ mime: p.mime, blob: api.base64ToBlob(p.data, p.mime) })),
  };
  showGift(story, id);
}

// The link has ended, but stories the child made here can still be heard.
async function madeHere(id) {
  const list = await store.allMade().catch(() => []);
  if (!list.length) return {};
  const back = () => openGift(id);
  return { secondLabel: 'maker.mine', second: () => maker.mine({ storyLang: storyCode(), childLang: storyCode(), shareId: id, back, backLabel: 'lesson.back' }) };
}

function showGift(story, id, sample = null) {
  const root = screen('gift', { nav: false, rerender: () => showGift(story, id, sample) });
  if (sample?.fromHome) closeButton(showHome);
  const patch = giftPatch(coverOf(story.lesson));
  patch.append(...[0, 1, 2, 3, 4].map((i) => el('span', { class: `gift-star gift-star-${i}`, 'aria-hidden': 'true' }, icon('star'))));
  const open = el('button', { type: 'button', class: 'btn btn-main btn-open' }, el('span', { class: 'btn-label', text: t('gift.open') }));
  open.addEventListener('click', () => {
    open.disabled = true;
    // The first sound only plays after this tap. It also lets this one element
    // read every page later: iPhones remember that for each element.
    const voiceEl = new Audio();
    music.unlock();
    if (story.recording.length) playAudio(story.recording, 'story');
    else chime('gift');
    if (state.settings.autoplay !== false) {
      voiceEl.src = URL.createObjectURL(silence());
      voiceEl.play().catch(() => {});
    }
    const go = () => (sample ? openLesson(story, 'sample', { ...sample, voiceEl }) : openLesson(story, 'child', { shareId: id, voiceEl }));
    if (reducedMotion()) return go();
    patch.classList.add('opening');
    sparkle(patch, 14);
    setTimeout(go, 620);
  });
  root.append(el('section', { class: 'gift' },
    sample ? el('p', { class: 'patch-tag', text: t('sample.tag') }) : null,
    patch,
    el('h1', { class: 'gift-title', text: t(story.written && !story.letter ? 'written.from' : 'gift.from', { elder: elderName(story.elder) }) }),
    story.copy ? copyLabel(story.elder) : story.letter ? letterLabel(story.elder) : story.written ? writtenLabel(story.ready) : null,
    story.nickname ? el('p', { class: 'lead', text: t('gift.for', { name: story.nickname }) }) : null,
    open));
  focusHeading();
}

// From home the grandparent can go back to the quilt; on a child's phone the
// sample stands alone.
async function openSample({ fromHome = false } = {}) {
  if (!fromHome) state.mode = 'child';
  try {
    const [sample] = await Promise.all([fetch('/sample.json', { cache: 'no-cache' }).then((res) => res.json()), loadConfig()]);
    // Only a real grandparent's recording. Without it there is no "Hear Nani":
    // a computer voice never stands in for them.
    const blob = state.sampleVoice ? await api.soundFile(sample.recordingFile).catch(() => null) : null;
    showGift({ ...sample, recording: blob ? [{ blob }] : [] }, null, { fromHome });
  } catch {
    messageScreen({ name: 'gift', iconName: 'wifi', title: 'gift.offline', help: 'gift.offlineHelp', actionLabel: 'action.tryAgain', action: () => openSample({ fromHome }), ...(fromHome ? { secondLabel: 'action.home', second: showHome } : {}) });
  }
}

// ---------- story videos ----------

const videosButton = (back) => button(t('video.open'), { kind: 'soft', iconName: 'video', cls: 'btn-wide btn-videos', onclick: () => openVideos(back) });

// Our own checked stories, and those this child made on this phone. The made
// ones passed the same safety checks, and the server reads aloud only those.
async function openVideos(back) {
  if (!back) state.mode = 'child';
  try {
    const [own, made] = await Promise.all([fetch('/videos.json', { cache: 'no-cache' }).then((r) => { if (!r.ok) throw new Error('missing'); return r.json(); }), store.allMade().catch(() => []), loadConfig()]);
    const videos = [
      ...own.videos.map((v) => ({ title: v.title, under: v.titleEn, cover: v.cover, lang: 'hi-IN', underLang: 'en-IN', pages: v.pages.map((p) => ({ text: p.hi, under: p.en, picture: p.picture, play: p.play, audio: p.audio })) })),
      ...made.slice(0, 5).map((s) => ({ made: s, title: s.lesson.title, under: s.translation?.title, lang: s.storyLang, underLang: s.childLang, pages: s.lesson.pages.map((p, i) => ({ text: p.text, under: s.translation?.pages[i].text, picture: p.picture, play: p.play })) })),
    ];
    const root = screen('videos', { nav: false, rerender: () => openVideos(back) });
    if (back) closeButton(back);
    showReel(root, videos, {
      changed: (on) => playMusic(on),
      claim: (h) => { if (player !== h) { stopAudio(); player = h; } hush(); },
      label: (v) => (v.made ? madeLabel() : writtenLabel(true)),
      sound: async (v, i) => {
        if (v.pages[i].audio) return api.soundFile(v.pages[i].audio);
        if (!v.made) return null;
        const s = v.made;
        return api.base64ToBlob((await api.speak(s.voice ? s.voice.pages[i] : s.lesson.pages[i].text, s.voice ? 'hi-IN' : s.storyLang, undefined, s.passes?.pages[i], { mood: moodOf(s.lesson.pages[i].play) })).audio, 'audio/wav');
      },
      ending: () => el('div', { class: 'message' }, el('div', { class: 'message-art' }, picture('moonlit_roof')), el('h2', { text: t('video.end') }), el('p', { class: 'lead', text: t('video.endHelp') }),
        state.making ? maker.makeButton({ storyLang: storyCode(), childLang: storyCode(), elder: null, back: () => openVideos(back), backLabel: 'lesson.back' }) : null),
    });
  } catch {
    messageScreen({ name: 'videos', iconName: 'wifi', title: 'gift.offline', help: 'err.offlineHelp', actionLabel: 'action.tryAgain', action: () => openVideos(back), ...(back ? { secondLabel: 'lesson.close', second: back } : {}) });
  }
}

// ---------- start ----------

let config = null;
const loadConfig = () => (config ||= readConfig());
async function readConfig() {
  try {
    const c = await api.getConfig();
    state.sharing = Boolean(c.sharing);
    state.making = c.making !== false;
    state.sampleVoice = c.sampleVoice === true;
    state.copying = c.copying === true;
  } catch { state.sharing = false; config = null; } // asked again next time
}

async function boot() {
  const s = state.settings;
  const asked = loadConfig(); // the first screen does not wait for this
  await loadMenus(s.uiLang || (/^hi\b/i.test(navigator.language) ? 'hi' : null));
  await setLang(s.uiLang || guessLang());
  buildChrome();
  const m = location.pathname.match(/^\/s\/([^/]+)$/);
  if (m) {
    document.body.classList.add('child-phone');
    return openGift(decodeURIComponent(m[1]));
  }
  if (location.pathname === '/sample') { document.body.classList.add('child-phone'); return openSample(); }
  if (location.pathname === '/videos') { document.body.classList.add('child-phone'); return openVideos(); }
  showHome();
  countVisit();
  await asked;
  // Sending is possible after all: show its buttons, and look for results.
  if (state.sharing && ['home', 'lesson'].includes(document.body.dataset.screen) && !document.querySelector('dialog[open]')) state.rerender?.();
}

boot();
