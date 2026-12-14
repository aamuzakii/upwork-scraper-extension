// HSK 6 deck: the 50 most frequent words of the official HSK 2.0 Level 6 list.
//
// Source: the official 2500-word HSK 2.0 (2012) Level 6 vocabulary, ordered by
// corpus frequency. The 50 entries below are simply the first 50 of that
// ordering, so "most used" is a fact about the list, not a guess. The full 2500
// are at glxxyz/hskhsk.com, "HSK Official With Definitions 2012 L6 freqorder".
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
// readings, only the ones a HSK 6 learner will meet are listed — rare or
// classical variants are left out so the card stays readable; the full set is
// in the source list.

(() => {
  const overlay = globalThis.productivityOverlay;
  if (!overlay) return;

  // `level` is the HSK 2.0 level the word belongs to; every word here is 6.
  // `hint` is a short part-of-speech cue, because HSK 6 words are frequently
  // polysemous and the bare gloss misleads.
  const WORDS = [
    { hanzi: "哦", pinyin: "ò · ó · é", english: "oh (understanding) | oh (doubt)", hint: "interj." },
    { hanzi: "嘿", pinyin: "hēi", english: "hey; interjection for calling attention", hint: "interj." },
    { hanzi: "嗨", pinyin: "hāi", english: "hi; hey (loanword); oh; alas", hint: "interj." },
    { hanzi: "嘛", pinyin: "ma · má", english: "particle marking something as obvious | (colloquial) what?", hint: "part." },
    { hanzi: "家伙", pinyin: "jiāhuo", english: "guy; chap | tool; weapon", hint: "n." },
    { hanzi: "啦", pinyin: "la · lā · lá", english: "sentence-final particle (了 + 啊)", hint: "part." },
    { hanzi: "喂", pinyin: "wèi · wéi", english: "hey; to feed | hello (on the phone)", hint: "interj. / v." },
    { hanzi: "哇", pinyin: "wā · wa", english: "wow | particle used after words ending in u or ao", hint: "interj. / part." },
    { hanzi: "拜托", pinyin: "bàituō", english: "to ask a favor; please!", hint: "v." },
    { hanzi: "而已", pinyin: "éryǐ", english: "that's all; nothing more", hint: "part." },
    { hanzi: "夫人", pinyin: "fūrén", english: "lady; madam; Mrs.; wife", hint: "n." },
    { hanzi: "尸体", pinyin: "shītǐ", english: "dead body; corpse; carcass", hint: "n." },
    { hanzi: "现场", pinyin: "xiànchǎng", english: "scene (of an incident); on the spot", hint: "n." },
    { hanzi: "监狱", pinyin: "jiānyù", english: "prison; jail", hint: "n." },
    { hanzi: "啥", pinyin: "shá", english: "what? (colloquial)", hint: "pron." },
    { hanzi: "死亡", pinyin: "sǐwáng", english: "to die; death; be dead", hint: "n. / v." },
    { hanzi: "拥有", pinyin: "yōngyǒu", english: "have; possess", hint: "v." },
    { hanzi: "凶手", pinyin: "xiōngshǒu", english: "murderer; assassin; assailant", hint: "n." },
    { hanzi: "屁股", pinyin: "pìgu", english: "butt; rear; rump", hint: "n." },
    { hanzi: "选手", pinyin: "xuǎnshǒu", english: "athlete; contestant; player", hint: "n." },
    { hanzi: "投票", pinyin: "tóupiào", english: "vote; poll", hint: "n. / v." },
    { hanzi: "撒谎", pinyin: "sā huǎng", english: "to tell lies", hint: "v." },
    { hanzi: "武器", pinyin: "wǔqì", english: "weapon; arms", hint: "n." },
    { hanzi: "发誓", pinyin: "fāshì", english: "to vow; to pledge; swear", hint: "v." },
    { hanzi: "心眼儿", pinyin: "xīnyǎnr", english: "mind; intention; willingness to accept new ideas", hint: "n." },
    { hanzi: "意识", pinyin: "yìshi", english: "realize; consciousness; awareness; sense", hint: "n. / v." },
    { hanzi: "线索", pinyin: "xiànsuǒ", english: "clue; trail; thread (of a story)", hint: "n." },
    { hanzi: "砸", pinyin: "zá", english: "to smash; to pound; to break; fail", hint: "v." },
    { hanzi: "失踪", pinyin: "shī zōng", english: "be missing; be unaccounted for", hint: "v." },
    { hanzi: "真相", pinyin: "zhēnxiàng", english: "the actual facts; reality", hint: "n." },
    { hanzi: "恐怖", pinyin: "kǒngbù", english: "afraid; terror", hint: "adj. / n." },
    { hanzi: "性感", pinyin: "xìnggǎn", english: "sex appeal; sexy; sexuality", hint: "adj. / n." },
    { hanzi: "意味着", pinyin: "yìwèizhe", english: "signify; to mean; imply", hint: "v." },
    { hanzi: "交易", pinyin: "jiāoyì", english: "business transaction; deal; trade", hint: "n." },
    { hanzi: "恶心", pinyin: "ěxin", english: "disgusting; nauseous | bad habit; vice", hint: "adj." },
    { hanzi: "舞蹈", pinyin: "wǔdǎo", english: "dance; dancing", hint: "n." },
    { hanzi: "副", pinyin: "fù", english: "deputy; assistant; vice- | measure word for pairs", hint: "pref. / mw." },
    { hanzi: "事件", pinyin: "shìjiàn", english: "event; happening; incident", hint: "n." },
    { hanzi: "攻击", pinyin: "gōngjī", english: "to attack; accuse; to charge", hint: "v. / n." },
    { hanzi: "试图", pinyin: "shìtú", english: "to try; to attempt", hint: "v." },
    { hanzi: "淘汰", pinyin: "táotài", english: "to eliminate; to weed out", hint: "v." },
    { hanzi: "子弹", pinyin: "zǐdàn", english: "bullet; cartridge", hint: "n." },
    { hanzi: "毒品", pinyin: "dúpǐn", english: "drugs; narcotics; poison", hint: "n." },
    { hanzi: "袭击", pinyin: "xíjī", english: "surprise attack; to raid", hint: "v. / n." },
    { hanzi: "灵魂", pinyin: "línghún", english: "soul; spirit; conscience", hint: "n." },
    { hanzi: "爆炸", pinyin: "bàozhà", english: "explode; explosion; blow up", hint: "v. / n." },
    { hanzi: "玩意儿", pinyin: "wányìr", english: "thing; toy; gadget", hint: "n." },
    { hanzi: "盯", pinyin: "dīng", english: "to stare; to gaze", hint: "v." },
    { hanzi: "愚蠢", pinyin: "yúchǔn", english: "silly; stupid", hint: "adj." },
    { hanzi: "跟踪", pinyin: "gēnzōng", english: "to follow; to tail; to shadow", hint: "v." },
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
      meta: `HSK 6 · ${served}/${WORDS.length}`,
      revealLabel: "Show pinyin",
      nextLabel: "Next word",
    };
  }

  overlay.registerProvider({
    id: "hsk6",
    title: "Chinese · HSK 6",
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
