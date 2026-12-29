// The phone's own Back button. The app has one address, so without this Back
// would leave it from any screen. Each screen says what one step back means;
// null means: leave the app. An open dialog is closed first.
let back = null;
let popping = false;
let leaving = false;
let now = 0;
const step = () => history.state?.step || 0;
const push = () => { now = step() + 1; history.pushState({ step: now }, ''); };

// One more entry for Back to use up.
export function guard() { if (!popping) push(); }
export function setBack(fn) { back = fn; if (fn) guard(); }

export function listenBack() {
  now = step();
  addEventListener('popstate', () => {
    const forward = step() > now;
    now = step();
    if (leaving) { if (!now) leaving = false; return; }
    if (forward) return;
    popping = true;
    try {
      const dialog = [...document.querySelectorAll('dialog[open]')].pop();
      if (dialog) dialog.dispatchEvent(new Event('cancel', { cancelable: true }));
      else if (back) back();
      else leave();
    } finally { popping = false; }
    if (back && !leaving && !step()) push();
  });
}

// Past all our own entries. If the app was opened first there is nothing
// before them: then we stop at the first one, and the next Back closes it.
function leave() {
  leaving = true;
  const n = step();
  const timer = setTimeout(() => { if (n) history.go(-n); else leaving = false; }, 200);
  addEventListener('pagehide', () => { clearTimeout(timer); leaving = false; }, { once: true });
  history.go(-(n + 1));
}
