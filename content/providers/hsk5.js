// HSK 5 deck: the 50 most frequent words of the official HSK 2.0 Level 5 list.
//
// Source: the official 1300-word HSK 2.0 (2012) Level 5 vocabulary, ordered by
// corpus frequency. The 50 entries below are simply the first 50 of that
// ordering, so "most used" is a fact about the list, not a guess. The full 1300
// are at glxxyz/hskhsk.com, "HSK Official With Definitions 2012 L5 freqorder".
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
// readings, only the ones a HSK 5 learner will meet are listed — rare or
// classical variants are left out so the card stays readable; the full set is
// in the source list.

(() => {
  const overlay = globalThis.productivityOverlay;
  if (!overlay) return;

  // `level` is the HSK 2.0 level the word belongs to; every word here is 5.
  // `hint` is a short part-of-speech cue, because HSK 5 words are frequently
  // polysemous and the bare gloss misleads.
  const WORDS = [
    { hanzi: "嗯", pinyin: "ēn · én · ěn · èn · en", english: "hmm; uh; (interjection of hesitation, agreement, surprise)", hint: "interj." },
    { hanzi: "杀", pinyin: "shā", english: "to kill; to murder", hint: "v." },
    { hanzi: "所", pinyin: "suǒ", english: "place; that which; (mw for houses, buildings)", hint: "n. / mw." },
    { hanzi: "正", pinyin: "zhèng · zhēng", english: "straight; correct; just (right); currently | first lunar month", hint: "adj. / adv. / n." },
    { hanzi: "搞", pinyin: "gǎo", english: "to do; to make; to be engaged in", hint: "v." },
    { hanzi: "亲爱", pinyin: "qīn'ài", english: "beloved; dear", hint: "adj." },
    { hanzi: "宝贝", pinyin: "bǎobèi", english: "treasure; precious things; darling; baby", hint: "n." },
    { hanzi: "枪", pinyin: "qiāng", english: "gun; spear", hint: "n." },
    { hanzi: "如何", pinyin: "rúhé", english: "how; what way", hint: "pron." },
    { hanzi: "女士", pinyin: "nǚshì", english: "lady; madam", hint: "n." },
    { hanzi: "根", pinyin: "gēn", english: "root; base; (mw for long, slender objects)", hint: "n. / mw." },
    { hanzi: "根本", pinyin: "gēnběn", english: "root; essence; fundamental; (not) at all; simply", hint: "n. / adj. / adv." },
    { hanzi: "确定", pinyin: "quèdìng", english: "definite; certain; to determine", hint: "adj. / v." },
    { hanzi: "兄弟", pinyin: "xiōngdì", english: "brothers; younger brother", hint: "n." },
    { hanzi: "抓", pinyin: "zhuā", english: "to grab; to catch; to arrest", hint: "v." },
    { hanzi: "或许", pinyin: "huòxǔ", english: "perhaps; maybe", hint: "adv." },
    { hanzi: "救", pinyin: "jiù", english: "to save; to rescue", hint: "v." },
    { hanzi: "唯一", pinyin: "wéiyī", english: "only; sole", hint: "adj." },
    { hanzi: "表现", pinyin: "biǎoxiàn", english: "to show; to display; performance", hint: "v. / n." },
    { hanzi: "拍", pinyin: "pāi", english: "to clap; to pat; to shoot (a photo, a film)", hint: "v." },
    { hanzi: "呆", pinyin: "dāi", english: "stupid; blank; to stay", hint: "adj. / v." },
    { hanzi: "绝对", pinyin: "juéduì", english: "absolute; definite", hint: "adj. / adv." },
    { hanzi: "整个", pinyin: "zhěnggè", english: "whole; entire; total", hint: "adj." },
    { hanzi: "处理", pinyin: "chǔlǐ", english: "to deal with; to process; to treat", hint: "v." },
    { hanzi: "行动", pinyin: "xíngdòng", english: "action; to move; to get around", hint: "n. / v." },
    { hanzi: "失去", pinyin: "shīqù", english: "to lose (time, an opportunity, work)", hint: "v." },
    { hanzi: "派", pinyin: "pài", english: "to dispatch; to send; (mw for groups, schools of thought)", hint: "v. / mw." },
    { hanzi: "靠", pinyin: "kào", english: "to depend on; to lean on; near; to trust", hint: "v. / prep." },
    { hanzi: "作为", pinyin: "zuòwéi", english: "to regard as; to act as; action; deed", hint: "v. / prep. / n." },
    { hanzi: "曾经", pinyin: "céngjīng", english: "once; previously (something that happened before)", hint: "adv." },
    { hanzi: "总统", pinyin: "zǒngtǒng", english: "president (of a country)", hint: "n." },
    { hanzi: "伤害", pinyin: "shānghài", english: "to injure; to harm; to wound", hint: "v." },
    { hanzi: "控制", pinyin: "kòngzhì", english: "to control", hint: "v." },
    { hanzi: "首", pinyin: "shǒu", english: "head; chief; first; (mw for poems and songs)", hint: "n. / mw." },
    { hanzi: "偷", pinyin: "tōu", english: "to steal; to pilfer", hint: "v." },
    { hanzi: "哈", pinyin: "hā", english: "ha (sound of laughter); to exhale", hint: "interj. / v." },
    { hanzi: "糟糕", pinyin: "zāogāo", english: "terrible; too bad; what a mess", hint: "adj." },
    { hanzi: "保持", pinyin: "bǎochí", english: "to keep; to maintain; to hold", hint: "v." },
    { hanzi: "证据", pinyin: "zhèngjù", english: "evidence; proof; testimony", hint: "n." },
    { hanzi: "事实", pinyin: "shìshí", english: "fact; in fact", hint: "n." },
    { hanzi: "家庭", pinyin: "jiātíng", english: "family; household", hint: "n." },
    { hanzi: "装", pinyin: "zhuāng", english: "to load; to pack; to pretend; to install; clothing", hint: "v. / n." },
    { hanzi: "秘密", pinyin: "mìmì", english: "a secret; confidential", hint: "n. / adj." },
    { hanzi: "直", pinyin: "zhí", english: "straight; vertical; frank; directly; continuously", hint: "adj. / adv." },
    { hanzi: "简直", pinyin: "jiǎnzhí", english: "simply; at all", hint: "adv." },
    { hanzi: "的确", pinyin: "díquè", english: "really; indeed", hint: "adv." },
    { hanzi: "血", pinyin: "xuè · xiě", english: "blood", hint: "n." },
    { hanzi: "方", pinyin: "fāng", english: "square; direction; side", hint: "n. / adj." },
    { hanzi: "方式", pinyin: "fāngshì", english: "way; manner; style; fashion", hint: "n." },
    { hanzi: "瞧", pinyin: "qiáo", english: "to look at; to see (colloquial)", hint: "v." },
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
      meta: `HSK 5 · ${served}/${WORDS.length}`,
      revealLabel: "Show pinyin",
      nextLabel: "Next word",
    };
  }

  overlay.registerProvider({
    id: "hsk5",
    title: "Chinese · HSK 5",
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
