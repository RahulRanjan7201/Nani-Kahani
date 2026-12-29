// A photo of a grandparent's letter becomes a lesson: choose the photo, let
// Sarvam read it, check the words, then make the lesson like any other story.
import { el, button, announce } from './ui.js';
import { icon } from './art.js';
import { t, LANGUAGE_CODES, languageName, storyCode, tag } from './i18n.js';
import * as api from './api.js';

const LONGEST_SIDE = 2000;

// Smaller, upright and as a plain JPEG. Drawing it again also leaves out what
// a phone hides in a photo, such as where it was taken.
async function shrink(file) {
  const img = await createImageBitmap(file);
  const k = Math.min(1, LONGEST_SIDE / Math.max(img.width, img.height));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(img.width * k));
  c.height = Math.max(1, Math.round(img.height * k));
  const g = c.getContext('2d');
  g.fillStyle = '#fff';
  g.fillRect(0, 0, c.width, c.height);
  g.drawImage(img, 0, 0, c.width, c.height);
  img.close();
  const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.85));
  if (!blob) throw new Error('no photo');
  return blob;
}

export function createLetter({ screen, messageScreen, focusHeading, errorText, makeLesson, home }) {
  let photo = null; // kept only until the words are read, or this is left
  let lang = null;

  function open() {
    lang = lang || storyCode();
    const root = screen('letter', { nav: false, rerender: open, back: leave });
    const err = el('p', { id: 'l-error', class: 'send-error', role: 'alert' });
    const preview = el('div', { class: 'letter-preview', hidden: true });
    const file = el('input', { id: 'l-photo', type: 'file', accept: 'image/jpeg,image/png', class: 'sr-only', 'aria-describedby': 'l-privacy l-error' });
    const pick = el('label', { for: 'l-photo', class: 'btn btn-soft btn-wide' }, icon('camera'), el('span', { class: 'btn-label', text: t('letter.photo') }));
    const agree = el('input', { type: 'checkbox', name: 'agree' });
    const langs = el('select', { id: 'l-lang' }, ...LANGUAGE_CODES.map((c) => el('option', { value: c, selected: c === lang, text: languageName(c) })));
    agree.addEventListener('change', () => { err.textContent = ''; });
    langs.addEventListener('change', () => { lang = langs.value; });
    const show = () => {
      preview.hidden = !photo;
      if (!photo) return;
      const img = el('img', { alt: t('letter.photo'), src: URL.createObjectURL(photo) });
      img.addEventListener('load', () => URL.revokeObjectURL(img.src), { once: true });
      preview.replaceChildren(img);
    };
    file.addEventListener('change', async () => {
      if (!file.files[0]) return;
      err.textContent = '';
      try { photo = await shrink(file.files[0]); } catch { photo = null; err.textContent = t('letter.badPhoto'); }
      show();
    });
    const form = el('form', { class: 'family letter', novalidate: true },
      el('h1', { text: t('letter.title') }),
      el('p', { class: 'lead', text: t('letter.intro') }),
      el('div', { class: 'field letter-photo' }, file, pick, preview),
      el('div', { class: 'field' }, el('label', { for: 'l-lang', text: t('letter.lang') }), langs),
      el('p', { id: 'l-privacy', class: 'note', text: t('letter.privacy') }),
      el('div', { class: 'field' }, el('label', { class: 'choice choice-check' }, agree, el('span', { text: t('letter.agree') }))),
      err,
      el('div', { class: 'stack' },
        button(t('letter.read'), { kind: 'main', iconName: 'words', cls: 'btn-wide', type: 'submit' }),
        button(t('record.cancel'), { kind: 'quiet', onclick: leave })));
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!photo) { err.textContent = t('letter.needPhoto'); file.focus(); return; }
      if (!agree.checked) { err.textContent = t('letter.needAgree'); agree.focus(); return; }
      read();
    });
    root.append(form);
    show();
    focusHeading();
  }

  function leave() { photo = null; lang = null; home(); }

  async function read() {
    const root = screen('making', { nav: false, lockLang: true });
    root.append(el('section', { class: 'making' }, el('h1', { text: t('letter.reading') }), el('p', { class: 'hint', text: t('make.wait') })));
    focusHeading();
    try {
      const { text } = await api.readLetter(photo, lang);
      photo = null;
      check(text);
    } catch (e) {
      const [title, help, iconName] = e.code === 'letter_unread' ? ['letter.unread', 'letter.unreadHelp', 'camera'] : errorText(e.code);
      messageScreen({ name: 'making', iconName, title, help, actionLabel: 'action.tryAgain', action: open, secondLabel: 'action.home', second: leave, back: leave });
    }
  }

  // Reading handwriting can go wrong, so nothing is made from words that a
  // person has not seen.
  function check(text) {
    const root = screen('letter', { nav: false, lockLang: true, back: leave });
    const words = el('textarea', { id: 'l-words', rows: '9', maxlength: '4000', lang: tag(lang), 'aria-describedby': 'l-help' });
    words.value = text;
    const form = el('form', { class: 'family letter', novalidate: true },
      el('h1', { text: t('letter.check') }),
      el('p', { id: 'l-help', class: 'lead', text: t('letter.checkHelp') }),
      el('div', { class: 'field' }, el('label', { for: 'l-words', text: t('letter.words') }), words),
      el('div', { class: 'stack' },
        button(t('letter.make'), { kind: 'main', iconName: 'check', cls: 'btn-wide', type: 'submit' }),
        button(t('record.cancel'), { kind: 'quiet', onclick: leave })));
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const transcript = words.value.trim();
      if (!transcript) { announce(t('letter.unread')); words.focus(); return; }
      const storyLang = lang;
      lang = null;
      makeLesson({ letter: true, transcript, storyLang });
    });
    root.append(form);
    focusHeading();
  }

  return { open };
}
