'use strict';
// Stories written ahead of time. Shown, and labelled as ready-made, when the
// app could not write a safe new one.
const fs = require('node:fs');
const path = require('node:path');
const { cleanLesson } = require('./lesson');

const pictures = ['tree', 'bird', 'mango', 'moon'];
const answers = [1, 0, 2];
const TEXT = {
  'hi-IN': {
    title: 'तोते का मीठा आम',
    pages: ['एक बगीचे में हरे रंग का एक तोता रहता था।', 'एक दिन उसे पेड़ के नीचे रोती हुई छोटी चिड़िया मिली।', 'तोते ने अपना मीठा आम चिड़िया के साथ बाँटा।', 'रात को दोनों दोस्त चाँद देखते हुए आराम से सो गए।'],
    words: ['तोता', 'बगीचा', 'चिड़िया', 'आम', 'दोस्त'],
    questions: [['तोता कहाँ रहता था?', ['नदी में', 'बगीचे में', 'घर में']], ['तोते को कौन मिला?', ['छोटी चिड़िया', 'एक गाय', 'एक मछली']], ['तोते ने क्या बाँटा?', ['पतंग', 'रोटी', 'मीठा आम']]],
    ask: 'बचपन में आप किसके साथ आम खाते थे?', idea: 'बचपन का सबसे प्यारा दोस्त',
  },
  'en-IN': {
    title: "The parrot's sweet mango",
    pages: ['A green parrot lived in a garden.', 'One day he met a little bird crying under a tree.', 'The parrot shared his sweet mango with the bird.', 'That night the two friends watched the moon and slept well.'],
    words: ['parrot', 'garden', 'bird', 'mango', 'friend'],
    questions: [['Where did the parrot live?', ['In a river', 'In a garden', 'In a house']], ['Who did the parrot meet?', ['A little bird', 'A cow', 'A fish']], ['What did the parrot share?', ['A kite', 'Some bread', 'A sweet mango']]],
    ask: 'Who did you share mangoes with when you were little?', idea: 'Your best friend when you were little',
  },
};

// The other languages come from scripts/translate-menus.js.
try { Object.assign(TEXT, JSON.parse(fs.readFileSync(path.join(__dirname, 'ready-stories.json'), 'utf8')), { 'hi-IN': TEXT['hi-IN'], 'en-IN': TEXT['en-IN'] }); } catch { /* not made yet: Hindi and English */ }

function readyStory(storyLang, childLang) {
  const from = TEXT[storyLang] ? storyLang : 'hi-IN';
  const to = TEXT[childLang] ? childLang : 'en-IN';
  const build = (lang) => cleanLesson({
    title: TEXT[lang].title,
    pages: TEXT[lang].pages.map((text, i) => ({ text, picture: pictures[i] })),
    words: TEXT[from].words.map((word, i) => ({ word, meaning: TEXT[to].words[i] })),
    questions: TEXT[lang].questions.map(([q, choices], i) => ({ q, choices, answer: answers[i] })),
    ask: TEXT[lang].ask,
    ...(lang === from ? { idea: TEXT[lang].idea } : {}),
  });
  const hindi = TEXT['hi-IN'];
  return {
    lesson: build(from), translation: from === to ? null : build(to), storyLang: from, childLang: to,
    ...(from === 'mai-IN' ? { voice: { pages: hindi.pages, words: hindi.words, ask: hindi.ask } } : {}),
  };
}

module.exports = { readyStory, READY_TEXT: TEXT };
