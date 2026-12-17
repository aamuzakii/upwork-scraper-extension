-- Starter cards for the Anki deck: the first 25 words of HSK 5 and of HSK 6,
-- taken from content/providers/hsk5.js and hsk6.js. Each card is stored the way
-- the built-in decks show it: hanzi on the front, pinyin on the back, and
-- "part of speech · English" in extra.
--
-- Run this in the Supabase SQL editor after sql/anki-cards.sql. It skips a word
-- that is already in the deck, so running it again adds nothing.
--
-- The rows in this file came from the import script, which is not saved. To
-- add more words, copy further entries from those two files in the same shape.

insert into public.anki_cards (deck, front, back, extra, tags, media)
select v.deck, v.front, v.back, v.extra, v.tags, v.media
from (values
  ('Chinese', '嗯', 'ēn · én · ěn · èn · en', 'interj. · hmm; uh; (interjection of hesitation, agreement, surprise)', array['hsk','hsk-5']::text[], array[]::text[]),
  ('Chinese', '杀', 'shā', 'v. · to kill; to murder', array['hsk','hsk-5']::text[], array[]::text[]),
  ('Chinese', '所', 'suǒ', 'n. / mw. · place; that which; (mw for houses, buildings)', array['hsk','hsk-5']::text[], array[]::text[]),
  ('Chinese', '正', 'zhèng · zhēng', 'adj. / adv. / n. · straight; correct; just (right); currently | first lunar month', array['hsk','hsk-5']::text[], array[]::text[]),
  ('Chinese', '搞', 'gǎo', 'v. · to do; to make; to be engaged in', array['hsk','hsk-5']::text[], array[]::text[]),
  ('Chinese', '亲爱', 'qīn''ài', 'adj. · beloved; dear', array['hsk','hsk-5']::text[], array[]::text[]),
  ('Chinese', '宝贝', 'bǎobèi', 'n. · treasure; precious things; darling; baby', array['hsk','hsk-5']::text[], array[]::text[]),
  ('Chinese', '枪', 'qiāng', 'n. · gun; spear', array['hsk','hsk-5']::text[], array[]::text[]),
  ('Chinese', '如何', 'rúhé', 'pron. · how; what way', array['hsk','hsk-5']::text[], array[]::text[]),
  ('Chinese', '女士', 'nǚshì', 'n. · lady; madam', array['hsk','hsk-5']::text[], array[]::text[]),
  ('Chinese', '根', 'gēn', 'n. / mw. · root; base; (mw for long, slender objects)', array['hsk','hsk-5']::text[], array[]::text[]),
  ('Chinese', '根本', 'gēnběn', 'n. / adj. / adv. · root; essence; fundamental; (not) at all; simply', array['hsk','hsk-5']::text[], array[]::text[]),
  ('Chinese', '确定', 'quèdìng', 'adj. / v. · definite; certain; to determine', array['hsk','hsk-5']::text[], array[]::text[]),
  ('Chinese', '兄弟', 'xiōngdì', 'n. · brothers; younger brother', array['hsk','hsk-5']::text[], array[]::text[]),
  ('Chinese', '抓', 'zhuā', 'v. · to grab; to catch; to arrest', array['hsk','hsk-5']::text[], array[]::text[]),
  ('Chinese', '或许', 'huòxǔ', 'adv. · perhaps; maybe', array['hsk','hsk-5']::text[], array[]::text[]),
  ('Chinese', '救', 'jiù', 'v. · to save; to rescue', array['hsk','hsk-5']::text[], array[]::text[]),
  ('Chinese', '唯一', 'wéiyī', 'adj. · only; sole', array['hsk','hsk-5']::text[], array[]::text[]),
  ('Chinese', '表现', 'biǎoxiàn', 'v. / n. · to show; to display; performance', array['hsk','hsk-5']::text[], array[]::text[]),
  ('Chinese', '拍', 'pāi', 'v. · to clap; to pat; to shoot (a photo, a film)', array['hsk','hsk-5']::text[], array[]::text[]),
  ('Chinese', '呆', 'dāi', 'adj. / v. · stupid; blank; to stay', array['hsk','hsk-5']::text[], array[]::text[]),
  ('Chinese', '绝对', 'juéduì', 'adj. / adv. · absolute; definite', array['hsk','hsk-5']::text[], array[]::text[]),
  ('Chinese', '整个', 'zhěnggè', 'adj. · whole; entire; total', array['hsk','hsk-5']::text[], array[]::text[]),
  ('Chinese', '处理', 'chǔlǐ', 'v. · to deal with; to process; to treat', array['hsk','hsk-5']::text[], array[]::text[]),
  ('Chinese', '行动', 'xíngdòng', 'n. / v. · action; to move; to get around', array['hsk','hsk-5']::text[], array[]::text[]),
  ('Chinese', '哦', 'ò · ó · é', 'interj. · oh (understanding) | oh (doubt)', array['hsk','hsk-6']::text[], array[]::text[]),
  ('Chinese', '嘿', 'hēi', 'interj. · hey; interjection for calling attention', array['hsk','hsk-6']::text[], array[]::text[]),
  ('Chinese', '嗨', 'hāi', 'interj. · hi; hey (loanword); oh; alas', array['hsk','hsk-6']::text[], array[]::text[]),
  ('Chinese', '嘛', 'ma · má', 'part. · particle marking something as obvious | (colloquial) what?', array['hsk','hsk-6']::text[], array[]::text[]),
  ('Chinese', '家伙', 'jiāhuo', 'n. · guy; chap | tool; weapon', array['hsk','hsk-6']::text[], array[]::text[]),
  ('Chinese', '啦', 'la · lā · lá', 'part. · sentence-final particle (了 + 啊)', array['hsk','hsk-6']::text[], array[]::text[]),
  ('Chinese', '喂', 'wèi · wéi', 'interj. / v. · hey; to feed | hello (on the phone)', array['hsk','hsk-6']::text[], array[]::text[]),
  ('Chinese', '哇', 'wā · wa', 'interj. / part. · wow | particle used after words ending in u or ao', array['hsk','hsk-6']::text[], array[]::text[]),
  ('Chinese', '拜托', 'bàituō', 'v. · to ask a favor; please!', array['hsk','hsk-6']::text[], array[]::text[]),
  ('Chinese', '而已', 'éryǐ', 'part. · that''s all; nothing more', array['hsk','hsk-6']::text[], array[]::text[]),
  ('Chinese', '夫人', 'fūrén', 'n. · lady; madam; Mrs.; wife', array['hsk','hsk-6']::text[], array[]::text[]),
  ('Chinese', '尸体', 'shītǐ', 'n. · dead body; corpse; carcass', array['hsk','hsk-6']::text[], array[]::text[]),
  ('Chinese', '现场', 'xiànchǎng', 'n. · scene (of an incident); on the spot', array['hsk','hsk-6']::text[], array[]::text[]),
  ('Chinese', '监狱', 'jiānyù', 'n. · prison; jail', array['hsk','hsk-6']::text[], array[]::text[]),
  ('Chinese', '啥', 'shá', 'pron. · what? (colloquial)', array['hsk','hsk-6']::text[], array[]::text[]),
  ('Chinese', '死亡', 'sǐwáng', 'n. / v. · to die; death; be dead', array['hsk','hsk-6']::text[], array[]::text[]),
  ('Chinese', '拥有', 'yōngyǒu', 'v. · have; possess', array['hsk','hsk-6']::text[], array[]::text[]),
  ('Chinese', '凶手', 'xiōngshǒu', 'n. · murderer; assassin; assailant', array['hsk','hsk-6']::text[], array[]::text[]),
  ('Chinese', '屁股', 'pìgu', 'n. · butt; rear; rump', array['hsk','hsk-6']::text[], array[]::text[]),
  ('Chinese', '选手', 'xuǎnshǒu', 'n. · athlete; contestant; player', array['hsk','hsk-6']::text[], array[]::text[]),
  ('Chinese', '投票', 'tóupiào', 'n. / v. · vote; poll', array['hsk','hsk-6']::text[], array[]::text[]),
  ('Chinese', '撒谎', 'sā huǎng', 'v. · to tell lies', array['hsk','hsk-6']::text[], array[]::text[]),
  ('Chinese', '武器', 'wǔqì', 'n. · weapon; arms', array['hsk','hsk-6']::text[], array[]::text[]),
  ('Chinese', '发誓', 'fāshì', 'v. · to vow; to pledge; swear', array['hsk','hsk-6']::text[], array[]::text[]),
  ('Chinese', '心眼儿', 'xīnyǎnr', 'n. · mind; intention; willingness to accept new ideas', array['hsk','hsk-6']::text[], array[]::text[])
) as v(deck, front, back, extra, tags, media)
where not exists (
  select 1 from public.anki_cards a
  where a.deck = v.deck and a.front = v.front and a.tags @> array['hsk']::text[]
)
returning id, deck, front, tags[2] as level;
