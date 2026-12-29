// Choosing the computer voice that reads a story, and how it reads each page.
import { t } from './i18n.js';
import { el, button } from './ui.js';

let list = null;
// Kept as a promise: two askers share one download.
const load = () => {
  list = list || fetch('/voices.json').then((r) => { if (!r.ok) throw new Error('missing'); return r.json(); });
  list.catch(() => { list = null; });
  return list;
};
const nameOf = (id) => id[0].toUpperCase() + id.slice(1);

// The feeling of a page, from the effects that were chosen for it. voices.js
// on the server turns it into speed and expression.
const CALM = { air: ['stars', 'fireflies', 'snow'], sound: ['night', 'wind', 'rain'] };
const LIVELY = { air: ['sparkles'], sound: ['drum', 'bells', 'train'], move: ['balloon', 'kite'] };
export function moodOf(play) {
  const has = (set) => Object.entries(set).some(([kind, names]) => names.includes(play?.[kind]));
  return has(CALM) ? 'calm' : has(LIVELY) ? 'lively' : 'plain';
}

// `lang()` is the language that will be heard, `hear(speaker)` says a short
// greeting in it. Gives { node, value() }: null means the app chooses.
export function voicePicker({ id, value = null, hear, onPick = () => {} }) {
  const select = el('select', { id, name: 'speaker', 'aria-describedby': `${id}-hint` }, el('option', { value: '', text: t('speaker.auto') }));
  const hearIt = button(t('speaker.hear'), { kind: 'soft', iconName: 'speaker', cls: 'btn-wide btn-try-voice' });
  hearIt.addEventListener('click', async () => {
    if (hearIt.getAttribute('aria-busy') === 'true') return;
    hearIt.setAttribute('aria-busy', 'true');
    try { await hear(select.value || null, hearIt); } finally { hearIt.removeAttribute('aria-busy'); }
  });
  select.addEventListener('change', () => onPick(select.value || null));
  const node = el('div', { class: 'field voice-picker' }, el('label', { for: id, text: t('speaker.label') }), select, hearIt, el('p', { id: `${id}-hint`, class: 'hint', text: t('speaker.hint') }));
  // Without the list the app still chooses a voice by itself.
  load().then((v) => {
    for (const kind of ['female', 'male']) {
      select.append(el('optgroup', { label: t(`speaker.${kind}`) }, ...v[kind].map((s) => el('option', { value: s, selected: s === value, text: v.deep.includes(s) ? `${nameOf(s)} (${t('speaker.deep')})` : nameOf(s) }))));
    }
  }).catch(() => {});
  return { node, value: () => select.value || null };
}
