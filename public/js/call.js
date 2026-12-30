// "Call Nani": a phone number an adult types once. It is kept only in this
// browser and used only in a tel: link. It is never sent to the server.
import { icon } from './art.js';
import { t, elderName } from './i18n.js';
import { el, button, openDialog } from './ui.js';

const KEY = 'nani-kahani-call';

function numbers() {
  try { const v = JSON.parse(localStorage.getItem(KEY) || '{}'); return v && typeof v === 'object' ? v : {}; } catch { return {}; }
}
let memory = {}; // private windows may refuse to save: still works for this visit
export const numberOf = (elder) => cleanNumber(numbers()[elder] || memory[elder] || '');
function keep(elder, number) {
  const next = { ...numbers(), [elder]: number };
  if (!number) delete next[elder];
  memory = { ...memory, [elder]: number };
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* kept in memory */ }
}

// Digits in Indian scripts become 0-9. Returns '' unless it looks like a full
// phone number, so nothing else can end up in the link.
export function cleanNumber(text) {
  const plain = [...String(text)].map((ch) => {
    if (!/\p{Nd}/u.test(ch)) return ch;
    let n = 0;
    for (let c = ch.codePointAt(0) - 1; n < 9 && /\p{Nd}/u.test(String.fromCodePoint(c)); c--) n++;
    return String(n);
  }).join('').replace(/[\s().\-\u2010-\u2015]/g, '');
  return /^\+?\d{8,15}$/.test(plain) ? plain : '';
}

// The big call button. Before there is a number, it asks an adult for one.
// `labelKey` gets the elder's name.
export function callButton(elder, labelKey) {
  const box = el('div', { class: 'call-box' });
  const label = () => t(labelKey, { elder: elderName(elder) });
  function draw(focus) {
    const number = numberOf(elder);
    const main = number
      ? el('a', { class: 'btn btn-main btn-call', href: `tel:${number}` }, icon('phone'), el('span', { class: 'btn-label', text: label() }))
      : button(label(), { kind: 'main', iconName: 'phone', cls: 'btn-call', onclick: () => askNumber(elder, () => draw(true)) });
    box.replaceChildren(main);
    if (number) box.append(button(t('call.change'), { kind: 'quiet', onclick: () => askNumber(elder, () => draw(true)) }));
    if (focus) main.focus();
  }
  draw();
  return box;
}

// In the sample the same button only explains itself. It never reads or keeps
// a number, and there is no tel: link.
export function demoCallButton(elder, labelKey) {
  const name = elderName(elder);
  return el('div', { class: 'call-box' },
    button(t(labelKey, { elder: name }), { kind: 'main', iconName: 'phone', cls: 'btn-call', onclick: () => openDialog({
      title: t('demo.title'),
      build(body, d) { body.append(el('p', { class: 'sheet-text', text: t('demo.text', { elder: name }) }), button(t('demo.ok'), { kind: 'main', onclick: () => d.close() })); },
    }) }),
    el('p', { class: 'hint demo-tag', text: t('demo.tag') }));
}

function askNumber(elder, done) {
  const name = elderName(elder);
  const old = numberOf(elder);
  openDialog({
    title: t('call.title'),
    build(body, d) {
      const err = el('p', { id: 'call-err', class: 'send-error', role: 'alert' });
      const input = el('input', { id: 'call-number', type: 'tel', inputmode: 'tel', maxlength: '24', autocomplete: 'off', value: old, 'aria-describedby': 'call-hint call-err' });
      const form = el('form', { class: 'stack', novalidate: true },
        el('div', { class: 'field' }, el('label', { for: 'call-number', text: t('call.number', { elder: name }) }), input,
          el('p', { id: 'call-hint', class: 'hint', text: t('call.hint') }), err),
        button(t('family.save'), { kind: 'main' }),
        old ? button(t('call.remove'), { kind: 'quiet', iconName: 'trash', onclick: () => { keep(elder, ''); d.close(); } }) : null);
      form.querySelector('.btn-main').setAttribute('type', 'submit');
      input.addEventListener('input', () => { err.textContent = ''; });
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const number = cleanNumber(input.value);
        if (!number) { err.textContent = t('call.bad'); input.focus(); return; }
        keep(elder, number);
        d.close();
      });
      body.append(el('p', { class: 'sheet-text', text: t('call.text') }), form);
    },
    onClose: done,
  });
}
