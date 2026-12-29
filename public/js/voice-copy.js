// "Add my voice": a grandparent reads a consent sentence aloud, and that same
// recording is the sample for an AI copy of their voice. The sample stays on
// this phone (store.js). The server refuses it if the sentence was not said.
import { icon } from './art.js';
import { t, getLang, formatDate } from './i18n.js';
import { el, button, announce, confirmDialog } from './ui.js';
import * as store from './store.js';
import * as api from './api.js';
import { canRecord, startRecording } from './recorder.js';

const RATE = 24000;
const MAX_MS = 14500; // Sarvam takes samples of up to 15 seconds
const MIN_MS = 5000;

// Whatever the phone recorded, as plain WAV: Sarvam does not list WebM.
async function toWav(blob) {
  const AC = window.AudioContext || window.webkitAudioContext;
  const ctx = new AC();
  const sound = await ctx.decodeAudioData(await blob.arrayBuffer()).finally(() => ctx.close());
  const length = Math.floor(Math.min(sound.duration, 14.9) * RATE);
  const off = new OfflineAudioContext(1, length, RATE);
  const src = off.createBufferSource();
  src.buffer = sound;
  src.connect(off.destination);
  src.start();
  const pcm = (await off.startRendering()).getChannelData(0);
  const out = new DataView(new ArrayBuffer(44 + pcm.length * 2));
  const text = (at, s) => [...s].forEach((c, i) => out.setUint8(at + i, c.charCodeAt(0)));
  text(0, 'RIFF'); out.setUint32(4, 36 + pcm.length * 2, true); text(8, 'WAVEfmt ');
  out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, 1, true);
  out.setUint32(24, RATE, true); out.setUint32(28, RATE * 2, true); out.setUint16(32, 2, true); out.setUint16(34, 16, true);
  text(36, 'data'); out.setUint32(40, pcm.length * 2, true);
  pcm.forEach((v, i) => out.setInt16(44 + i * 2, Math.max(-1, Math.min(1, v)) * 32767, true));
  return new Blob([out.buffer], { type: 'audio/wav' });
}

// The consent sentence and its check exist in these menus only. In another menu
// a voice cannot be added, but one that is there can be used and deleted.
export const canAgree = () => ['hi', 'en'].includes(getLang());

export function createVoiceCopy({ screen, messageScreen, focusHeading, playAudio, errorText, getElder }) {
  const load = () => store.getVoice().catch(() => null);
  // The sample, if it belongs to whoever is telling the stories now.
  const ready = async () => { const v = await load(); return v && v.elder === getElder() ? v : null; };

  function setup(back) {
    if (!canRecord()) return messageScreen({ name: 'voice', iconName: 'mic', title: 'record.unsupported', help: 'record.unsupportedHelp', actionLabel: 'lesson.back', action: back });
    const again = () => setup(back);
    const drop = () => { if (rec) rec.cancel(); rec = null; back(); };
    // Back keeps a recording that is running or being checked.
    screen('voice', { nav: false, rerender: again, back: () => { if (!rec && !cancel.disabled) drop(); } });
    const agree = el('input', { type: 'checkbox', name: 'agree' });
    const go = button(t('record.startLabel'), { kind: 'main', iconName: 'mic', cls: 'btn-wide btn-sample-rec' });
    const status = el('p', { class: 'lead', role: 'status', 'aria-live': 'polite' });
    const cancel = button(t('record.cancel'), { kind: 'quiet', onclick: drop });
    let rec = null;
    go.disabled = true;
    agree.addEventListener('change', () => { go.disabled = !agree.checked; });

    async function stop() {
      if (!rec) return;
      const r = rec;
      rec = null;
      go.disabled = true;
      cancel.disabled = true;
      const out = await r.stop();
      status.textContent = t('copy.checking');
      try {
        if (out.ms < MIN_MS || !out.pieces.length) throw Object.assign(new Error('short'), { code: 'no_consent' });
        const blob = await toWav(out.pieces[0].blob);
        const { pass } = await api.checkVoice(blob);
        await store.putVoice({ blob, pass, elder: getElder(), createdAt: Date.now() });
      } catch (err) {
        const [title, help, iconName] = err.code === 'no_consent' ? ['copy.notHeard', 'copy.notHeardHelp', 'mic'] : errorText(err.code);
        return messageScreen({ name: 'voice', iconName, title, help, actionLabel: 'action.tryAgain', action: again, secondLabel: 'lesson.back', second: back });
      }
      messageScreen({ name: 'voice', iconName: 'check', title: 'copy.saved', help: 'copy.savedHelp', actionLabel: 'tour.done', action: back });
    }

    go.addEventListener('click', async () => {
      if (rec) return stop();
      go.disabled = true;
      try {
        rec = await startRecording({ maxMs: MAX_MS, onAutoStop: stop, onTick: (ms) => { if (rec) status.textContent = t('lesson.sayListening') + ` 0:${String(Math.floor(ms / 1000)).padStart(2, '0')}`; } });
      } catch {
        return messageScreen({ name: 'voice', iconName: 'mic', title: 'record.micError', help: 'record.micHelp', actionLabel: 'action.tryAgain', action: again, secondLabel: 'lesson.back', second: back });
      }
      if (!go.isConnected) { rec.cancel(); rec = null; return; }
      go.disabled = false;
      agree.disabled = true;
      document.getElementById('lang-switch').hidden = true;
      go.replaceChildren(icon('stop'), el('span', { class: 'btn-label', text: t('copy.done') }));
    });

    document.getElementById('main').append(el('section', { class: 'family voice-setup' },
      el('h1', { text: t('copy.title') }),
      el('p', { class: 'lead', text: t('copy.intro') }),
      el('ul', { class: 'copy-points' }, ['copy.point1', 'copy.point2', 'copy.point3', 'copy.point4'].map((k) => el('li', { text: t(k) }))),
      el('label', { class: 'choice choice-check' }, agree, el('span', { text: t('copy.agree') })),
      el('div', { class: 'copy-read' }, el('p', { class: 'hint', text: t('copy.read') }), el('p', { class: 'copy-sentence', text: t('copy.sentence') })),
      status, el('div', { class: 'stack' }, go, cancel)));
    focusHeading();
  }

  // The part of Family about the sample.
  async function familyPart(back) {
    const v = await load();
    if (!v && !canAgree()) return null;
    const box = el('div', { class: 'field family-install family-voice' }, el('h2', { text: t('copy.title') }));
    if (!v) box.append(el('p', { class: 'hint', text: t('copy.intro') }), button(t('copy.add'), { kind: 'soft', iconName: 'mic', onclick: () => setup(back) }));
    else {
      box.append(el('p', { class: 'hint', text: `${t('copy.have')} (${t(`elder.${v.elder}`)}, ${formatDate(v.createdAt)})` }),
        button(t('copy.hear'), { kind: 'soft', iconName: 'play', onclick: () => playAudio([{ blob: v.blob }], 'sample') }),
        canAgree() ? button(t('copy.again'), { kind: 'soft', iconName: 'mic', onclick: () => setup(back) }) : '',
        button(t('copy.delete'), { kind: 'quiet', iconName: 'trash', onclick: async () => {
          if (!await confirmDialog({ title: t('copy.delete'), text: t('copy.deleteText'), yes: t('story.deleteYes'), no: t('send.cancel') })) return;
          await store.deleteVoice();
          back();
          announce(t('copy.deleted'));
        } }));
    }
    return box;
  }

  return { ready, setup, familyPart };
}
