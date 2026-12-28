// "Put the app on your phone": the browser's own install question where there
// is one (Chrome and others on Android), and short written steps elsewhere.
import { el, button, announce, openDialog } from './ui.js';
import { t } from './i18n.js';
import * as store from './store.js';

let ask = null; // the browser's install question, once it offers one
let installed = false;
let dismissed = false; // also holds when the phone cannot save settings

const removeCard = () => document.querySelector('.install-card')?.remove();
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); ask = e; });
addEventListener('appinstalled', () => { installed = true; ask = null; removeCard(); announce(t('install.done')); });

const running = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isApple = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isPhone = () => matchMedia('(pointer: coarse)').matches;
export const canInstall = () => !installed && !running();

async function install() {
  if (!ask) return steps();
  const question = ask;
  ask = null; // the browser lets each question be asked once
  try {
    question.prompt();
    if ((await question.userChoice).outcome === 'accepted') removeCard();
  } catch { steps(); }
}

function steps() {
  const kind = isApple() ? 'apple' : 'other';
  openDialog({
    title: t('install.title'),
    build(body, d) {
      body.append(
        el('ol', { class: 'install-steps' }, [1, 2, 3].map((n) => el('li', { text: t(`install.${kind}${n}`) }))),
        isApple() ? el('p', { class: 'sheet-text consent', text: t('install.appleNote') }) : '',
        button(t('tour.done'), { kind: 'main', onclick: () => d.close() }));
    },
  });
}

export const installButton = (kind = 'soft') => button(t('install.button'), { kind, iconName: 'install', cls: 'btn-install', onclick: install });

// On home, on phones only, until it is installed or put away.
export function installCard() {
  if (!canInstall() || !isPhone() || dismissed || store.getSettings().installHidden) return null;
  const card = el('section', { class: 'install-card', 'aria-label': t('install.title') },
    el('img', { class: 'install-pic', src: '/icons/icon-192.png', alt: '', width: '64', height: '64' }),
    el('div', {}, el('h2', { text: t('install.title') }), el('p', { text: t('install.text') })),
    el('div', { class: 'install-actions' }, button(t('install.later'), { kind: 'quiet', onclick: () => {
      dismissed = true;
      store.saveSettings({ installHidden: true });
      card.remove();
      announce(t('install.where'));
    } }), installButton()));
  return card;
}
