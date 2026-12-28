// Our own quilt pictures for "Make a story", drawn from the same cut-cloth
// shapes as art.js. Fixed strings, never story text.

export const choicePictures = (C, S) => {
  const skin = '#c98a5b';
  const face = (x, y, r = 13) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${skin}"/><circle cx="${x - r * 0.36}" cy="${y}" r="1.8" fill="${C.ink}"/><circle cx="${x + r * 0.36}" cy="${y}" r="1.8" fill="${C.ink}"/><path d="M${x - 4} ${y + 5} q4 4 8 0" fill="none" stroke="${C.ink}" stroke-width="1.8" stroke-linecap="round"/>`;
  const hills = `<path d="M0 78 Q30 60 60 76 T120 72 V120 H0 Z" fill="${C.leaf}"/>`;
  const hut = (x, y, c) => `<rect x="${x}" y="${y}" width="26" height="22" fill="${c}"/><path d="M${x - 5} ${y} L${x + 13} ${y - 16} L${x + 31} ${y} Z" fill="${C.clay}"/><rect x="${x + 9}" y="${y + 8}" width="8" height="14" fill="${C.ink}"/>`;
  const mango = (x, y, k = 1) => `<path d="M${x} ${y} q${10 * k} ${-2 * k} ${10 * k} ${10 * k} q0 ${10 * k} ${-10 * k} ${10 * k} q${-9 * k} 0 ${-9 * k} ${-9 * k} q0 ${-10 * k} ${9 * k} ${-11 * k} z" fill="${C.marigold}"/>`;
  return {
    elephant: { bg: C.pink, body: `
      <rect x="36" y="76" width="13" height="24" rx="4" fill="${C.pale}"/><rect x="68" y="76" width="13" height="24" rx="4" fill="${C.pale}"/>
      <ellipse cx="58" cy="64" rx="32" ry="24" fill="${C.pale}"/><path d="M40 54 h32 v18 h-32 z" fill="${C.marigold}"/><path d="M43 57 h26 v12 h-26 z" ${S(C.ink)}/>
      <circle cx="87" cy="50" r="17" fill="${C.pale}"/><path d="M98 54 q10 16 2 30" fill="none" stroke="${C.pale}" stroke-width="9" stroke-linecap="round"/>
      <ellipse cx="78" cy="50" rx="9" ry="13" fill="${C.cream}"/><ellipse cx="78" cy="50" rx="6" ry="9.5" ${S(C.ink, 1.6)}/><circle cx="93" cy="46" r="2.4" fill="${C.ink}"/>
      <path d="M27 58 q-9 6 -7 16" fill="none" stroke="${C.ink}" stroke-width="2.5" stroke-linecap="round"/>` },
    parrot: { bg: C.pale, body: `
      <path d="M14 92 H106" stroke="${C.clay}" stroke-width="7" stroke-linecap="round"/><path d="M52 84 L36 112 L50 108 L62 88 Z" fill="${C.leaf}"/>
      <path d="M44 86 Q34 40 62 26 Q88 26 84 56 Q82 86 58 92 Z" fill="${C.leaf}"/><path d="M50 82 Q42 54 62 48 Q72 66 58 86 Z" fill="${C.marigold}"/><path d="M52 78 Q47 58 61 53" ${S(C.ink)}/>
      <path d="M82 38 q14 2 8 18 q-8 -2 -10 -8 z" fill="${C.pink}"/><circle cx="72" cy="40" r="5" fill="${C.cream}"/><circle cx="73" cy="40" r="2.4" fill="${C.ink}"/><path d="M58 58 q12 6 24 -2" ${S(C.pink, 3)}/>` },
    girl: { bg: C.marigold, body: `
      <path d="M60 62 L88 104 H32 Z" fill="${C.pink}"/><path d="M60 72 L78 99 H42 Z" ${S()}/><path d="M42 40 q-10 22 -6 34 M78 40 q10 22 6 34" fill="none" stroke="${C.ink}" stroke-width="7" stroke-linecap="round"/>
      <circle cx="60" cy="42" r="21" fill="${C.ink}"/>${face(60, 46, 16)}<path d="M44 40 q16 -16 32 0 q-16 -4 -32 0" fill="${C.ink}"/><circle cx="36" cy="76" r="4.5" fill="${C.pink}"/><circle cx="84" cy="76" r="4.5" fill="${C.pink}"/>` },
    boy: { bg: C.leaf, body: `
      <path d="M40 66 h40 l6 26 h-10 v12 h-32 v-12 h-10 z" fill="${C.marigold}"/><path d="M46 72 h28 v26 h-28 z" ${S(C.ink)}/>
      <circle cx="60" cy="40" r="20" fill="${C.ink}"/>${face(60, 45, 16)}<path d="M43 40 q6 -14 20 -11 q12 1 14 11 q-18 -8 -34 0" fill="${C.ink}"/>` },
    grandmother: { bg: C.pale, body: `
      <path d="M28 106 Q28 62 60 58 Q92 62 92 106 Z" fill="${C.pink}"/><path d="M36 102 Q38 70 60 66 Q82 70 84 102" ${S()}/>
      <path d="M34 62 Q32 20 60 20 Q88 20 86 62 Q60 76 34 62 Z" fill="${C.pink}"/><circle cx="60" cy="42" r="17" fill="${C.cream}"/>${face(60, 47, 15)}
      <circle cx="54.5" cy="47" r="5" fill="none" stroke="${C.ink}" stroke-width="1.6"/><circle cx="65.5" cy="47" r="5" fill="none" stroke="${C.ink}" stroke-width="1.6"/><circle cx="60" cy="37" r="2.4" fill="${C.pink}"/>` },
    cloud: { bg: C.ink, body: `
      <circle cx="40" cy="64" r="19" fill="${C.cream}"/><circle cx="62" cy="50" r="24" fill="${C.cream}"/><circle cx="84" cy="64" r="18" fill="${C.cream}"/><rect x="38" y="62" width="48" height="21" rx="9" fill="${C.cream}"/>
      <path d="M34 74 h54" ${S(C.ink)}/><circle cx="54" cy="56" r="2.8" fill="${C.ink}"/><circle cx="70" cy="56" r="2.8" fill="${C.ink}"/><path d="M56 63 q6 6 12 0" fill="none" stroke="${C.ink}" stroke-width="2.4" stroke-linecap="round"/>
      <circle cx="48" cy="62" r="3.4" fill="${C.pink}"/><circle cx="76" cy="62" r="3.4" fill="${C.pink}"/><path d="M46 92 v10 M62 92 v14 M78 92 v10" ${S(C.pale, 3)}/>` },
    village: { bg: C.pale, body: `<circle cx="94" cy="28" r="11" fill="${C.marigold}"/>${hills}${hut(18, 58, C.marigold)}${hut(72, 62, C.pink)}
      <path d="M60 120 Q52 100 62 84" fill="none" stroke="${C.cream}" stroke-width="7"/><path d="M8 100 H46 M74 100 H112" ${S()}/>` },
    train: { bg: C.cream, body: `
      <path d="M0 92 H120" stroke="${C.ink}" stroke-width="4"/><path d="M4 100 H116" ${S(C.clay, 4)}/><rect x="12" y="52" width="40" height="32" rx="3" fill="${C.pink}"/><rect x="18" y="58" width="11" height="11" fill="${C.pale}"/><rect x="35" y="58" width="11" height="11" fill="${C.pale}"/>
      <rect x="58" y="60" width="44" height="24" rx="4" fill="${C.leaf}"/><rect x="58" y="42" width="20" height="26" fill="${C.leaf}"/><rect x="63" y="47" width="10" height="11" fill="${C.pale}"/><rect x="88" y="46" width="8" height="16" fill="${C.ink}"/><path d="M52 78 h6" stroke="${C.ink}" stroke-width="4"/>
      <path d="M62 72 h36" ${S()}/><g fill="${C.ink}"><circle cx="22" cy="88" r="6"/><circle cx="42" cy="88" r="6"/><circle cx="68" cy="88" r="6"/><circle cx="92" cy="88" r="6"/></g><circle cx="94" cy="34" r="6" fill="${C.pale}"/><circle cx="82" cy="25" r="8" fill="${C.pale}"/>` },
    mango_garden: { bg: C.pale, body: `<path d="M0 90 H120 V120 H0 Z" fill="${C.leaf}"/>
      <rect x="28" y="58" width="9" height="38" fill="${C.clay}"/><rect x="82" y="58" width="9" height="38" fill="${C.clay}"/><circle cx="33" cy="44" r="24" fill="${C.leaf}"/><circle cx="87" cy="44" r="24" fill="${C.leaf}"/><circle cx="33" cy="44" r="19" ${S()}/><circle cx="87" cy="44" r="19" ${S()}/>
      ${mango(24, 38, 0.8)}${mango(42, 48, 0.8)}${mango(78, 46, 0.8)}${mango(95, 36, 0.8)}${mango(60, 88, 1.1)}` },
    fair: { bg: C.ink, body: `
      <path d="M60 52 L38 104 M60 52 L82 104" stroke="${C.cream}" stroke-width="4"/><circle cx="60" cy="52" r="32" fill="none" stroke="${C.marigold}" stroke-width="4"/><path d="M60 20 V84 M28 52 H92 M37 29 L83 75 M83 29 L37 75" ${S(C.pale)}/>
      <g fill="${C.pink}"><circle cx="60" cy="20" r="7"/><circle cx="92" cy="52" r="7"/><circle cx="60" cy="84" r="7"/><circle cx="28" cy="52" r="7"/></g><g fill="${C.leaf}"><circle cx="37" cy="29" r="7"/><circle cx="83" cy="29" r="7"/><circle cx="37" cy="75" r="7"/><circle cx="83" cy="75" r="7"/></g><circle cx="60" cy="52" r="6" fill="${C.cream}"/>` },
    moonlit_roof: { bg: C.ink, body: `
      <path d="M92 16 a17 17 0 1 0 12 28 a14 14 0 0 1 -12 -28" fill="${C.marigold}"/><g fill="${C.cream}"><circle cx="22" cy="24" r="2"/><circle cx="44" cy="16" r="2"/><circle cx="62" cy="34" r="2"/><circle cx="30" cy="46" r="2"/></g>
      <rect x="10" y="72" width="100" height="48" fill="${C.clay}"/><path d="M10 72 v-10 h10 v10 h10 v-10 h10 v10 h40 v-10 h10 v10 h10 v-10 h10 v10" fill="${C.clay}"/><path d="M16 80 H104" ${S()}/>
      <rect x="44" y="64" width="34" height="8" rx="3" fill="${C.pink}"/><rect x="24" y="90" width="16" height="16" fill="${C.marigold}"/><rect x="80" y="90" width="16" height="16" fill="${C.marigold}"/>` },
    finds_lost: { bg: C.leaf, body: `
      <circle cx="54" cy="50" r="28" fill="${C.pale}"/><circle cx="54" cy="50" r="28" fill="none" stroke="${C.ink}" stroke-width="6"/><path d="M75 71 L98 96" stroke="${C.clay}" stroke-width="11" stroke-linecap="round"/>
      <circle cx="46" cy="50" r="8" fill="none" stroke="${C.marigold}" stroke-width="5"/><path d="M54 50 h18 M66 50 v7 M72 50 v6" fill="none" stroke="${C.marigold}" stroke-width="5" stroke-linecap="round"/>` },
    makes_friend: { bg: C.cream, body: `
      <path d="M18 104 Q18 66 38 66 Q58 66 58 104 Z" fill="${C.leaf}"/><path d="M62 104 Q62 66 82 66 Q102 66 102 104 Z" fill="${C.pink}"/><circle cx="38" cy="44" r="18" fill="${C.ink}"/>${face(38, 48, 14)}<circle cx="82" cy="44" r="18" fill="${C.ink}"/>${face(82, 48, 14)}
      <path d="M48 86 H72" stroke="${skin}" stroke-width="8" stroke-linecap="round"/><path d="M60 26 q-9 -11 -13 -2 q-1 6 13 14 q14 -8 13 -14 q-4 -9 -13 2" fill="${C.marigold}"/>` },
    helps: { bg: C.marigold, body: `
      <path d="M16 96 Q34 70 60 78" fill="none" stroke="${skin}" stroke-width="13" stroke-linecap="round"/><path d="M104 40 Q88 66 62 64" fill="none" stroke="${skin}" stroke-width="13" stroke-linecap="round"/>
      <path d="M8 88 l16 18" stroke="${C.pink}" stroke-width="13"/><path d="M96 30 l16 16" stroke="${C.leaf}" stroke-width="13"/><path d="M52 71 h20" ${S(C.ink, 2.4)}/>
      <path d="M44 34 q-9 -11 -13 -2 q-1 6 13 14 q14 -8 13 -14 q-4 -9 -13 2" fill="${C.pink}"/>` },
    shares: { bg: C.pink, body: `
      <path d="M54 32 A30 30 0 0 0 54 92 Z" fill="${C.marigold}"/><path d="M66 32 A30 30 0 0 1 66 92 Z" fill="${C.marigold}"/><path d="M48 42 A21 21 0 0 0 48 82" ${S(C.clay)}/><path d="M72 42 A21 21 0 0 1 72 82" ${S(C.clay)}/>
      <path d="M22 62 H8 m6 -7 l-7 7 7 7 M98 62 h14 m-6 -7 l7 7 -7 7" fill="none" stroke="${C.cream}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>` },
    tries_again: { bg: C.pale, body: `
      <path d="M28 98 h18 v-18 h18 v-18 h18 v-18 h20" fill="none" stroke="${C.clay}" stroke-width="7" stroke-linejoin="round"/><path d="M34 106 h60" ${S(C.ink)}/>
      <path d="M22 66 A30 30 0 0 1 64 24" fill="none" stroke="${C.leaf}" stroke-width="6" stroke-linecap="round"/><path d="M58 14 L74 24 L58 36 Z" fill="${C.leaf}"/><path d="M94 14 l3.6 8 8.6 .8 -6.5 5.8 2 8.6 -7.7 -4.6 -7.7 4.6 2 -8.6 -6.5 -5.8 8.6 -.8z" fill="${C.marigold}"/>` },
    festival: { bg: C.ink, body: `
      <path d="M8 18 Q60 44 112 18" fill="none" stroke="${C.cream}" stroke-width="2.5"/><path d="M18 22 l12 5 -8 11z M42 30 l13 1 -7 12z M66 31 l13 -2 -5 13z M90 26 l12 -6 -2 14z" fill="${C.pink}"/>
      <path d="M26 78 H94 Q88 102 60 102 Q32 102 26 78 Z" fill="${C.clay}"/><path d="M34 86 H86" ${S()}/><path d="M60 48 Q76 66 60 78 Q44 66 60 48 Z" fill="${C.marigold}"/><path d="M60 60 Q67 69 60 75 Q53 69 60 60 Z" fill="${C.cream}"/>
      <g fill="${C.marigold}"><circle cx="24" cy="60" r="2.5"/><circle cx="96" cy="60" r="2.5"/><circle cx="36" cy="50" r="2"/><circle cx="84" cy="50" r="2"/></g>` },
    surprise: { bg: C.marigold, body: `
      <rect x="26" y="54" width="68" height="46" fill="${C.pink}"/><rect x="20" y="42" width="80" height="16" rx="3" fill="${C.pink}"/><rect x="54" y="42" width="12" height="58" fill="${C.leaf}"/><path d="M32 66 h16 v28 h-16 z M72 66 h16 v28 h-16 z" ${S()}/>
      <path d="M60 42 q-22 -4 -20 -16 q10 -8 20 16 q10 -24 20 -16 q2 12 -20 16" fill="${C.leaf}"/>` },
  };
};
