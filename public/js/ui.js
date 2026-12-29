// Small DOM helpers. Text always goes in with textContent, never innerHTML.
import { icon } from './art.js';
import { t } from './i18n.js';
import { guard } from './back.js';

export function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') node.className = v;
    else if (k === 'text') node.textContent = v;
    else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else if (k === 'dataset') Object.assign(node.dataset, v);
    // Through CSSOM: the CSP blocks style attributes.
    else if (k === 'style') node.style.cssText = v;
    else node.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat()) {
    if (c === null || c === undefined || c === false) continue;
    node.append(typeof c === 'string' ? document.createTextNode(c) : c);
  }
  return node;
}

// A button with an icon and a word. `kind`: main, soft, quiet, round.
export function button(label, { kind = 'soft', iconName, onclick, cls = '', ...rest } = {}) {
  return el('button', { type: 'button', class: `btn btn-${kind} ${cls}`, onclick, ...rest },
    iconName ? icon(iconName) : null, el('span', { class: 'btn-label', text: label }));
}

// Short messages. They take their own strip under the top bar, so they never
// cover a picture or a button, and go away by themselves.
let announcer;
export const hideToast = () => announcer?.classList.remove('show');
export function announce(text) {
  if (!announcer) {
    announcer = el('div', { class: 'toast', role: 'status', 'aria-live': 'polite' });
    document.getElementById('main').before(announcer);
  }
  announcer.textContent = '';
  hideToast();
  requestAnimationFrame(() => {
    announcer.textContent = text;
    announcer.classList.add('show');
    clearTimeout(announcer._t);
    announcer._t = setTimeout(hideToast, 4500);
  });
}

// Modal dialog: bottom sheet on phones, centred box on larger screens.
// Keeps focus inside, closes with Escape, and gives focus back to the opener.
export function openDialog({ title, build, onClose, labelId = 'dlg-title-' + Math.random().toString(36).slice(2) }) {
  const opener = document.activeElement;
  const dialog = el('dialog', { class: 'sheet', 'aria-labelledby': labelId });
  const body = el('div', { class: 'sheet-body' });
  const heading = el('h2', { id: labelId, class: 'sheet-title', text: title, tabindex: '-1' });
  const closeBtn = el('button', { type: 'button', class: 'sheet-close', 'aria-label': t('dialog.close'), onclick: () => close() }, icon('close'));
  dialog.append(el('div', { class: 'sheet-head' }, heading, closeBtn), body);
  document.body.append(dialog);

  let closed = false;
  function close(value) {
    if (closed) return;
    closed = true;
    dialog.close();
    dialog.remove();
    if (opener && document.contains(opener)) opener.focus();
    onClose && onClose(value);
  }
  dialog.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
  dialog.addEventListener('keydown', (e) => {
    if (e.key !== 'Tab') return;
    const items = [...dialog.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')].filter((x) => !x.disabled && x.offsetParent !== null);
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && (document.activeElement === first || document.activeElement === heading)) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });
  dialog.addEventListener('click', (e) => { if (e.target === dialog) close(); });

  const api = { close, body, dialog, setTitle: (s) => { heading.textContent = s; } };
  build(body, api);
  dialog.showModal();
  guard(); // the phone's Back closes it
  heading.focus();
  return api;
}

// Ask a yes/no question in a dialog. Resolves true or false.
// `safe` makes "no" the main choice, for questions about losing something.
export function confirmDialog({ title, text, yes, no, safe = false }) {
  return new Promise((resolve) => {
    openDialog({
      title,
      onClose: (v) => resolve(v === true),
      build(body, d) {
        if (text) body.append(el('p', { class: 'sheet-text', text }));
        const yesBtn = button(yes, { kind: safe ? 'soft' : 'main', onclick: () => d.close(true) });
        const noBtn = button(no, { kind: safe ? 'main' : 'soft', onclick: () => d.close(false) });
        body.append(el('div', { class: 'stack' }, safe ? [noBtn, yesBtn] : [yesBtn, noBtn]));
      },
    });
  });
}

export const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
