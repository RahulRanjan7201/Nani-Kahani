// "Help and safety": who to call, and a family secret word against copied
// voices. Nothing here goes to our server or to Sarvam. The numbers stay in
// this browser, and the secret word is never typed or kept anywhere.
import { icon, picture } from './art.js';
import { t, elderName } from './i18n.js';
import { el, button, openDialog } from './ui.js';
import { cleanNumber, numberOf } from './call.js';
import { chime, sparkle } from './play.js';

// Indian government helplines, checked on 30 December 2026: see README.
export const HELPLINES = { child: ['1098'], grand: ['14567', '1930'] };

const KEY = 'nani-kahani-safe';
let memory = {}; // private windows may refuse to save: still works for this visit
function read() {
  try { const v = JSON.parse(localStorage.getItem(KEY) || 'null'); return v && typeof v === 'object' ? v : memory; } catch { return memory; }
}
function save(patch) {
  memory = { ...read(), ...patch };
  try { localStorage.setItem(KEY, JSON.stringify(memory)); } catch { /* kept in memory */ }
}
const people = () => (Array.isArray(read().people) ? read().people : [])
  .map((p) => ({ name: String(p?.name || '').trim().slice(0, 24), number: cleanNumber(p?.number || '') })).filter((p) => p.name && p.number).slice(0, 2);

// A link opens the phone's own dialler or messages: the app never calls or
// sends by itself, so a wrong tap does no harm.
const link = (href, cls, iconName, label, text) => el('a', { class: `btn ${cls}`, href }, icon(iconName),
  el('span', { class: 'btn-label' }, el('span', { text: label }), text ? el('span', { class: 'safe-small', text }) : null));

export function showSafe(root, { kid, elder, redraw }) {
  const family = people();
  const nani = kid ? numberOf(elder) : '';
  const callable = [...family, ...(nani && !family.some((p) => p.number === nani) ? [{ name: elderName(elder), number: nani }] : [])];
  const first = callable[0];

  const change = (kind) => button(t(family.length ? 'safe.edit' : 'safe.add'), { kind, iconName: 'family', cls: 'btn-people', onclick: () => askPeople(redraw) });
  const addFirst = !kid && !first;

  const calls = el('section', { class: 'safe-card' },
    el('h1', { text: t('safe.title') }),
    el('p', { class: 'lead', text: t('safe.calm') }),
    kid ? el('p', { class: 'safe-near', text: t('safe.near') }) : null,
    el('div', { class: 'stack' },
      callable.map((p) => link(`tel:${p.number}`, 'btn-main btn-safe', 'phone', t('safe.call', { name: p.name }))),
      // "?&" is understood by both Android and iPhone.
      first ? link(`sms:${first.number}?&body=${encodeURIComponent(t('safe.messageText'))}`, 'btn-soft', 'chat', t('safe.message'), first.name) : addFirst ? change('main') : el('p', { class: 'hint', text: t('safe.none') }),
      link('tel:112', 'btn-112 btn-safe', 'phone', t('safe.112'), t('safe.112.text')),
      HELPLINES[kid ? 'child' : 'grand'].map((n) => link(`tel:${n}`, 'btn-soft', 'phone', t(`safe.${n}`), t(`safe.${n}.text`)))),
    el('p', { class: 'hint', text: t('safe.india') }),
    addFirst ? null : change('quiet'));

  const agreed = read().agreed === true;
  const word = el('section', { class: 'safe-card safe-word' },
    el('h2', {}, icon('shield'), el('span', { text: t('safe.word.title') })),
    el('p', { text: t(kid ? 'safe.word.child' : 'safe.word.grand', { elder: elderName(elder) }) }),
    el('p', { class: agreed ? 'safe-agreed' : '', role: 'status', text: t(agreed ? 'safe.word.agreed' : 'safe.word.how') }),
    el('div', { class: 'stack' },
      button(t('safe.practice'), { kind: 'main', iconName: 'play', cls: 'btn-practice', onclick: () => practise({ kid, elder }) }),
      button(t(agreed ? 'safe.word.reset' : 'safe.word.agree'), { kind: 'soft', iconName: agreed ? undefined : 'check', cls: 'btn-agree', onclick: () => {
        save({ agreed: !agreed });
        redraw();
        document.querySelector('.btn-agree')?.focus();
      } })));

  root.append(el('div', { class: 'safe' }, calls, word));
}

function askPeople(done) {
  const old = people();
  openDialog({
    title: t('call.title'),
    build(body, d) {
      const err = el('p', { id: 'safe-err', class: 'send-error', role: 'alert' });
      const rows = ['first', 'second'].map((which, i) => {
        const name = el('input', { id: `safe-name-${i}`, type: 'text', maxlength: '24', autocomplete: 'off', value: old[i]?.name || '', 'aria-describedby': 'safe-hint safe-err' });
        const number = el('input', { id: `safe-number-${i}`, type: 'tel', inputmode: 'tel', maxlength: '24', autocomplete: 'off', value: old[i]?.number || '', 'aria-describedby': 'safe-err' });
        return { name, number, node: el('fieldset', { class: 'safe-person' }, el('legend', { text: t(`safe.${which}`) }),
          el('div', { class: 'field' }, el('label', { for: name.id, text: t('safe.name') }), name),
          el('div', { class: 'field' }, el('label', { for: number.id, text: t('safe.number') }), number)) };
      });
      const form = el('form', { class: 'stack', novalidate: true }, el('p', { id: 'safe-hint', class: 'hint', text: t('safe.nameHint') }), rows.map((r) => r.node), err, button(t('family.save'), { kind: 'main' }));
      form.querySelector('.btn-main').setAttribute('type', 'submit');
      form.addEventListener('input', () => { err.textContent = ''; });
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const next = [];
        for (const r of rows) {
          const name = r.name.value.trim();
          const typed = r.number.value.trim();
          if (!name && !typed) continue; // left empty, or cleared to remove
          const number = cleanNumber(typed);
          if (!name || !number) { err.textContent = t('safe.needBoth'); (name ? r.number : r.name).focus(); return; }
          next.push({ name, number });
        }
        save({ people: next });
        d.close();
      });
      body.append(el('p', { class: 'sheet-text', text: t('call.text') }), form);
    },
    onClose: done,
  });
}

// Three pretend calls. A wrong answer can simply be tried again: there is no
// score, and nothing is kept.
function practise({ kid, elder }) {
  const calls = ['1', '2', '3'].map((n) => `safe.${kid ? 'c' : 'g'}${n}`);
  openDialog({
    title: t('safe.game.title'),
    build(body, d) {
      const show = (at) => {
        if (at === calls.length) return end();
        const key = calls[at];
        const msg = el('p', { class: 'answer-msg', role: 'status' });
        const next = button(t('lesson.next'), { kind: 'main', iconName: 'next', cls: 'safe-next', hidden: true, onclick: () => show(at + 1) });
        const answers = [['yes', true], ['no', false]].map(([k, right]) => {
          const b = el('button', { type: 'button', class: 'answer', onclick: () => {
            chime(right ? 'star' : 'retry');
            msg.textContent = t(right ? 'safe.right' : 'safe.wrong');
            b.classList.add(right ? 'right' : 'tried');
            b.disabled = true;
            if (!right) { answers[0].focus(); return; }
            answers.forEach((x) => { x.disabled = true; });
            sparkle(b, 8);
            next.hidden = false;
            next.focus();
          } }, el('span', { text: t(`${key}.${k}`) }));
          return b;
        });
        const question = el('p', { class: 'safe-call', tabindex: '-1', text: t(key, { elder: elderName(elder) }) });
        body.replaceChildren(
          el('p', { class: 'eyebrow', text: t('safe.game.count', { n: at + 1, total: calls.length }) }),
          el('div', { class: 'safe-ring' }, icon('phone')), question,
          el('div', { class: 'answers' }, at === 1 ? [...answers].reverse() : answers), msg, next);
        if (at) question.focus();
      };
      const end = () => {
        const title = el('h3', { tabindex: '-1', text: t('safe.rules') });
        body.replaceChildren(el('div', { class: 'message-art safe-art' }, picture('grandmother')), title,
          el('ol', { class: 'safe-rules' }, [1, 2, 3].map((n) => el('li', { text: t(`safe.rule${n}`) }))),
          button(t('send.done'), { kind: 'main', onclick: () => d.close() }));
        title.focus();
      };
      show(0);
    },
  });
}
