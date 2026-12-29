// Topics for a story the app writes, with three ideas each, and the small
// things a child can do along with a page. All fixed words of our own, from the
// menu files.
export const TOPICS = {
  animals: [['parrot', 'write.idea1'], ['elephant', 'idea.elephant'], ['cow', 'idea.cow']],
  festivals: [['diya', 'write.idea2'], ['festival', 'idea.holi'], ['fair', 'idea.fair']],
  sky: [['kite', 'write.idea3'], ['moon', 'idea.moon'], ['cloud', 'idea.cloud']],
  village: [['tree', 'idea.tree'], ['river', 'idea.river'], ['rain', 'idea.rain']],
  kind: [['shares', 'idea.share'], ['makes_friend', 'idea.sorry'], ['helps', 'idea.help']],
  adventure: [['train', 'idea.train'], ['mango_garden', 'idea.garden'], ['finds_lost', 'idea.map']],
  bedtime: [['moonlit_roof', 'idea.stars'], ['moon', 'idea.lullaby'], ['home', 'idea.house']],
  funny: [['food', 'idea.laddoo'], ['boy', 'idea.shoes'], ['surprise', 'idea.umbrella']],
};

const JOIN = {
  train: 'train', elephant: 'elephant', bird: 'wings', parrot: 'wings', rain: 'rain', cloud: 'rain', moon: 'moon', moonlit_roof: 'moon',
  cow: 'cow', kite: 'kite', fair: 'clap', festival: 'clap', food: 'yum', mango: 'yum', river: 'river',
};
// What to do on page `i`, or null. Each thing once in a story, and never on two
// pages in a row, so the story stays the main thing.
export function joinInFor(pages, i) {
  const used = new Set();
  let last = -2;
  for (let k = 0; k <= i; k++) {
    const what = JOIN[pages[k].picture];
    const now = what && !used.has(what) && k - last > 1 ? what : null;
    if (now) { used.add(now); last = k; }
    if (k === i) return now;
  }
  return null;
}

// A quiz question as it is read aloud. guardrails.js on the server has the same.
export const askAloud = ({ q, choices }) => { const all = `${q} ${choices.join('. ')}.`; return [...all].length <= 300 ? all : q; };
