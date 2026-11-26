// HSK 4 deck: the 50 most frequent words of the official HSK 2.0 Level 4 list.
//
// Source: the official 600-word HSK 2.0 (2012) Level 4 vocabulary, ordered by
// corpus frequency. The 50 entries below are simply the first 50 of that
// ordering, so "most used" is a fact about the list, not a guess. The full 600
// are at glxxyz/hskhsk.com, "HSK Official With Definitions 2012 L4 freqorder".
//
// This file only supplies cards. The panel, the schedule, the reveal flow and
// the deck switcher all live in content/productivity-overlay.js, which must
// load first (see manifest.json).
//
// Card shape:
//   prompt  汉字      always visible
//   answer   pīnyīn   revealed on click
//   detail   English  revealed with the pinyin
//
// Pinyin is written with tone marks rather than numbers — reading 4th-tone
// syllables as "shi4" trains the eye on numerals instead of the sound.
//
// A character appears in its simplified form. Where a word has several
// readings, only the ones a HSK 4 learner will meet are listed — rare or
// classical variants (与 yú, 弄 lòng, 俩 liǎng) are left out so the card stays
// readable; the full set is in the source list.

(() => {
  const overlay = globalThis.productivityOverlay;
  if (!overlay) return;

  // `level` is the HSK 2.0 level the word belongs to; every word here is 4.
  // `hint` is a short part-of-speech cue, because HSK 4 words are frequently
  // polysemous and the bare gloss misleads.
  const WORDS = [
    { hanzi: "得", pinyin: "dé · děi · de", english: "to obtain | must | (complement particle)", hint: "v. / part." },
    { hanzi: "死", pinyin: "sǐ", english: "to die; dead; fixed; extremely", hint: "v." },
    { hanzi: "干", pinyin: "gàn · gān", english: "to work; to do | dry; to concern", hint: "v. / adj." },
    { hanzi: "而", pinyin: "ér", english: "and; but; yet; while", hint: "conj." },
    { hanzi: "等", pinyin: "děng", english: "to wait; rank; equal; etc.", hint: "v. / part." },
    { hanzi: "当", pinyin: "dāng · dàng", english: "should; to act as; to manage | appropriate; to pawn", hint: "v. / adj." },
    { hanzi: "所有", pinyin: "suǒyǒu", english: "all; to have; to possess", hint: "adj. / v." },
    { hanzi: "也许", pinyin: "yěxǔ", english: "perhaps; probably; maybe", hint: "adv." },
    { hanzi: "行", pinyin: "xíng · háng", english: "to walk; OK; will do | row; a firm", hint: "v. / n." },
    { hanzi: "不过", pinyin: "búguò", english: "only; merely; but; however", hint: "conj." },
    { hanzi: "发生", pinyin: "fāshēng", english: "to happen; to occur; to take place", hint: "v." },
    { hanzi: "一切", pinyin: "yíqiè", english: "all; every; everything", hint: "pron." },
    { hanzi: "抱", pinyin: "bào", english: "to hold; to hug; to cradle in one's arms", hint: "v." },
    { hanzi: "抱歉", pinyin: "bàoqiàn", english: "to be sorry; to feel apologetic", hint: "adj." },
    { hanzi: "感觉", pinyin: "gǎnjué", english: "to feel; to become aware of; feeling", hint: "v. / n." },
    { hanzi: "肯定", pinyin: "kěndìng", english: "sure; definite; to affirm", hint: "adj. / v." },
    { hanzi: "棒", pinyin: "bàng", english: "stick; club; excellent; great", hint: "n. / adj." },
    { hanzi: "以", pinyin: "yǐ", english: "to use; according to; so as to; by", hint: "prep." },
    { hanzi: "以为", pinyin: "yǐwéi", english: "to think (mistakenly); to believe", hint: "v." },
    { hanzi: "掉", pinyin: "diào", english: "to drop; to fall; to lose", hint: "v." },
    { hanzi: "生活", pinyin: "shēnghuó", english: "life; livelihood; to live", hint: "n. / v." },
    { hanzi: "之", pinyin: "zhī", english: "of (literary 的); him, her, it", hint: "part." },
    { hanzi: "任何", pinyin: "rènhé", english: "any; whatever; whichever", hint: "pron." },
    { hanzi: "与", pinyin: "yǔ · yù", english: "and; with; to give | to participate", hint: "conj. / prep." },
    { hanzi: "弄", pinyin: "nòng", english: "to do; to manage; to handle; to make", hint: "v." },
    { hanzi: "却", pinyin: "què", english: "but; yet; however", hint: "adv." },
    { hanzi: "继续", pinyin: "jìxù", english: "to continue; to go on; to proceed", hint: "v." },
    { hanzi: "够", pinyin: "gòu", english: "enough; to reach; to be sufficient", hint: "adj. / v." },
    { hanzi: "父亲", pinyin: "fùqin", english: "father", hint: "n." },
    { hanzi: "完全", pinyin: "wánquán", english: "complete; whole; totally", hint: "adj. / adv." },
    { hanzi: "可是", pinyin: "kěshì", english: "but; however", hint: "conj." },
    { hanzi: "谈", pinyin: "tán", english: "to talk; to chat; to discuss", hint: "v." },
    { hanzi: "好像", pinyin: "hǎoxiàng", english: "as if; to seem to be", hint: "adv. / v." },
    { hanzi: "警察", pinyin: "jǐngchá", english: "police; police officer", hint: "n." },
    { hanzi: "场", pinyin: "chǎng · cháng", english: "place; field | (mw for events, games)", hint: "n. / mw." },
    { hanzi: "刚", pinyin: "gāng", english: "just (did); only a moment ago; firm", hint: "adv. / adj." },
    { hanzi: "呀", pinyin: "ya · yā", english: "ah; oh; (variant of 啊 after a, e, i, o, ü)", hint: "part." },
    { hanzi: "情况", pinyin: "qíngkuàng", english: "circumstances; state of affairs; situation", hint: "n." },
    { hanzi: "只要", pinyin: "zhǐyào", english: "so long as; provided that; if only", hint: "conj." },
    { hanzi: "份", pinyin: "fèn", english: "part; portion; (mw for documents, jobs, shares)", hint: "mw." },
    { hanzi: "底", pinyin: "dǐ", english: "bottom; base; background", hint: "n." },
    { hanzi: "到底", pinyin: "dàodǐ", english: "after all; in the end (in questions)", hint: "adv." },
    { hanzi: "成为", pinyin: "chéngwéi", english: "to become; to turn into", hint: "v." },
    { hanzi: "永远", pinyin: "yǒngyuǎn", english: "forever; eternal; always", hint: "adv. / adj." },
    { hanzi: "安全", pinyin: "ānquán", english: "safe; safety; secure; security", hint: "adj. / n." },
    { hanzi: "留", pinyin: "liú", english: "to leave behind; to retain; to stay", hint: "v." },
    { hanzi: "计划", pinyin: "jìhuà", english: "plan; project; to plan", hint: "n. / v." },
    { hanzi: "俩", pinyin: "liǎ", english: "(colloquial) two (people); the two of us", hint: "num." },
    { hanzi: "停", pinyin: "tíng", english: "to stop; to halt; to park (a car)", hint: "v." },
    { hanzi: "感谢", pinyin: "gǎnxiè", english: "to thank; to be grateful", hint: "v." },
  ];

  // One shuffled pass over the deck, then reshuffle. `served` tracks the
  // position inside the current pass so the card can report progress.
  let queue = [];
  let served = 0;

  function shuffled(list) {
    const copy = list.slice();
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function nextCard() {
    if (queue.length === 0) {
      queue = shuffled(WORDS);
      served = 0;
    }

    const word = queue.shift();
    served += 1;

    return {
      prompt: word.hanzi,
      answer: word.pinyin,
      detail: [word.hint, word.english].filter(Boolean).join(" · "),
      meta: `HSK 4 · ${served}/${WORDS.length}`,
      revealLabel: "Show pinyin",
      nextLabel: "Next word",
    };
  }

  overlay.registerProvider({
    id: "hsk4",
    title: "Chinese · HSK 4",
    // CJK characters are dense at small sizes, and they need a font stack that
    // actually has them: the quote serif stack does not.
    style: {
      promptFont:
        "600 clamp(38px, 13vw, 76px)/1.15 'Noto Sans SC', 'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', 'Source Han Sans SC', 'Noto Sans CJK SC', system-ui, sans-serif",
      promptWeight: "600",
      promptLetterSpacing: "0.04em",
      answerFont:
        "600 clamp(18px, 5.2vw, 26px)/1.4 system-ui, -apple-system, 'Segoe UI', sans-serif",
      answerLetterSpacing: "0.02em",
    },
    next: nextCard,
  });
})();