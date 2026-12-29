// Keeps the screen on while a story plays, on phones that offer it. The phone
// ends this by itself when it is locked; Play asks for it again.
let turn = 0;
let lock = null;
let wanted = false;

export async function awake(yes) {
  if (yes === wanted) return;
  wanted = yes;
  const mine = ++turn;
  lock?.release().catch(() => {});
  lock = null;
  if (!yes || !navigator.wakeLock) return;
  try {
    const got = await navigator.wakeLock.request('screen');
    if (mine === turn) lock = got; else got.release().catch(() => {}); // paused while the phone was asked
  } catch { /* low battery, or not allowed: the story still plays */ }
}
