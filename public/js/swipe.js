// Turning pages with a finger, for children who cannot read "Next" yet. A
// swipe only does what Next and Back may do: `may(d)` decides, `go(d)` turns.
import { reducedMotion } from './ui.js';

const EDGE = 24; // the phone's own back swipe starts here: we leave it alone
const START = 10; // less than this is a tap

export function swipeable(node, page, { may, go }) {
  let from = null;
  let sideways = false;
  let dx = 0;
  const settle = () => {
    from = null;
    sideways = false;
    if (!page.style.transform) return;
    page.style.transition = 'transform 200ms ease-out';
    page.style.transform = '';
  };
  node.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') return;
    if (from || !e.isPrimary) return settle(); // a second finger: no swipe
    if (e.clientX < EDGE || e.clientX > innerWidth - EDGE) return;
    from = { x: e.clientX, y: e.clientY, id: e.pointerId, time: e.timeStamp };
    dx = 0;
  });
  node.addEventListener('pointermove', (e) => {
    if (e.pointerId !== from?.id) return;
    dx = e.clientX - from.x;
    const dy = e.clientY - from.y;
    if (!sideways) {
      if (Math.hypot(dx, dy) < START) return;
      if (Math.abs(dx) < Math.abs(dy) * 1.3) { from = null; return; } // up or down: scrolling
      sideways = true;
      page.style.transition = 'none';
    }
    if (!reducedMotion()) page.style.transform = `translateX(${may(dx < 0 ? 1 : -1) ? dx : dx * 0.2}px)`;
  });
  node.addEventListener('pointerup', (e) => {
    if (e.pointerId !== from?.id) return;
    if (!sideways) { from = null; return; }
    const d = dx < 0 ? 1 : -1;
    const far = Math.abs(dx) > Math.min(90, innerWidth * 0.25);
    const quick = Math.abs(dx) > 40 && Math.abs(dx) / (e.timeStamp - from.time) > 0.5;
    noClick();
    if ((far || quick) && may(d)) { from = null; sideways = false; go(d); } else settle();
  });
  // Otherwise the browser thinks the page still glides, and the next tap only
  // stops that: an answer tapped right after a swipe would not count.
  node.addEventListener('touchmove', (e) => { if (sideways && e.cancelable) e.preventDefault(); }, { passive: false });
  node.addEventListener('pointercancel', (e) => { if (e.pointerId === from?.id) settle(); });
}

// The end of a swipe is not a tap on whatever lies under the finger.
function noClick() {
  const stop = (e) => { e.stopPropagation(); e.preventDefault(); };
  const over = () => { document.removeEventListener('click', stop, true); document.removeEventListener('pointerdown', over, true); };
  document.addEventListener('click', stop, true);
  document.addEventListener('pointerdown', over, true); // a new touch counts
  setTimeout(over, 40);
}

// Small fingers often tap twice. On child screens the second tap at the same
// spot does nothing. A mouse, a keyboard and a screen reader are not slowed.
export function ignoreDoubleTaps() {
  let kind = '';
  let last = { time: -1000, x: 0, y: 0 };
  document.addEventListener('pointerdown', (e) => { kind = e.pointerType; }, true);
  document.addEventListener('click', (e) => {
    // A tap on a label also clicks its box: that is one tap.
    if (kind !== 'touch' || !e.detail || !document.body.classList.contains('kid') || e.target.matches('input')) return;
    if (e.timeStamp - last.time < 350 && Math.hypot(e.clientX - last.x, e.clientY - last.y) < 40) { e.stopPropagation(); e.preventDefault(); return; }
    last = { time: e.timeStamp, x: e.clientX, y: e.clientY };
  }, true);
}
