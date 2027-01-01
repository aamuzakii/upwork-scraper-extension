# Quranic deck

Single Arabic words from the Quran.

Read `common.md` first.

**The goal:** when the user hears a verse recited, they understand it at once in
Bahasa Indonesia. So each word needs an Arabic sentence that sounds like its verse.

**Never put a whole verse, or an exact phrase of one, on any card or anywhere in this
extension.** The user treats verses as sacred (a phone goes to the toilet). A single
word is not a verse. Neither is a sentence modelled on a verse but changed, as
described under "The context sentence" below. The verse's meaning in Indonesian is also
fine, and wanted: see "The verse's meaning" below. Only its Arabic text is off limits.

| Column | Content |
|---|---|
| `deck` | `Quranic` |
| `front` | **one word only**, with vowel marks |
| `back` | one word when possible, dont too much, its meaning, bahasa indonesia |
| `extra` | below |

`extra`:

```
Surah Al-Qasas, ayat 76
tanū'u · akar ن و أ
Konteks: آتَاهَا أَبُوهَا كُنُوزًا إِنَّ مَفَاتِحَهَا لَتَنُوءُ بِالرِّجَالِ
Artinya: Ayahnya memberinya harta yang kunci-kuncinya saja berat dipikul para lelaki.
Arti ayat: Qarun termasuk kaum Musa, tetapi ia menzalimi mereka. Kami beri dia harta yang kunci-kuncinya saja berat dipikul sekelompok orang kuat.
```

## The context sentence

- A full sentence **in Arabic**, with vowel marks, then its meaning in Indonesian.
- Keep the structure and content close to the verse, and keep the vocab word in the
  same form as on `front`, so that the user recognizes the verse when listening.
- Always change something, so that it is not the Quran's text. A small change is
  enough: the pronoun (he to she), the person, the object or the place. Fix the grammar
  that depends on it.
- Compare it with the real verse before adding it. If it is identical to the verse or
  to a phrase of it, change it more.
- The changed sentence must not say anything false or disrespectful about Allah or the
  prophets. If a change would do that, use ordinary people and things instead.
- Do not present it as a verse: no quotation marks or verse brackets around it.

### A good example to follow

The user likes how this card uses its sentence (front `يَصَّدَّعُونَ`, back
`terpisah-pisah`):

```
Surah Ar-Rum, ayat 43
yaṣṣadda'ūn · akar ص د ع
Konteks: أَسْرِعْ إِلَى الْمَلْعَبِ قَبْلَ أَنْ يَنْتَهِيَ الْحَفْلُ، فَالنَّاسُ بَعْدَهُ يَصَّدَّعُونَ
Artinya: Segeralah ke lapangan sebelum acaranya selesai, karena setelah itu orang-orang terpisah-pisah.
Arti ayat: Hadapkanlah wajahmu kepada agama yang lurus sebelum datang hari dari Allah yang tidak dapat ditolak. Pada hari itu manusia terpisah-pisah.
```

Why it works:

- **Same skeleton as the verse:** a command, then "before … comes", then what people
  do after that. The vocab word closes the sentence, as it closes the verse.
- **Everyday scene:** a field and an event replace the verse's subject, so it is
  clearly not the Quran's text and says nothing about Allah or religion.
- **The scene explains the word:** people going separate ways when an event ends is
  easy to picture, so the meaning can be guessed from the sentence.

## The verse's meaning

The last line of `extra`, after the example: `Arti ayat:` and what the real verse says.
The user often knows each word but loses what the verse is about, so this line brings
the context back.

- **Indonesian only.** Never add the verse's Arabic, not even the phrase with the word.
- Give the whole verse. If it is long, give the part around the word, enough to follow
  it on its own.
- If the verse does not show who is speaking or who is meant, add it in brackets, e.g.
  `(Ucapan orang kafir yang mengejek hari kebangkitan.)`
- Use the same Indonesian word for the vocab word as on `back`, when it fits.
- Check the meaning against a published translation, not from memory alone.

## Root and spelling

The root is nice to have, not required. Skipping it is always fine.

- Add it only if you are quite sure of it **and** a quick lookup confirms it. Never
  from memory alone.
- Look it up in corpus.quran.com (Quranic Arabic Corpus). If that is blocked, the npm
  package `quran-search-engine` lists `roots` per verse in `dist/index.mjs` (`gid` =
  verse number counted from the start of the Quran). One lookup for all the words.
- If the lookup fails, is slow or disagrees with you, skip the root and add the cards
  without it. Do not go looking for other sources.

Copy the Arabic spelling from a real Quran text (e.g. api.alquran.cloud, edition
`quran-simple`) rather than typing it from memory. Say that meanings and context are
your own glosses, not from a tafsir.

Everything except the Arabic is in bahasa indonesia.
