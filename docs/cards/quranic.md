# Quranic deck

Single Arabic words from the Quran.

Read `common.md` first.

**Never put a whole verse, or a phrase of one, on any card or anywhere in this
extension.** The user treats verses as sacred (a phone goes to the toilet). A single
word is not a verse.

| Column | Content |
|---|---|
| `deck` | `Quranic` |
| `front` | **one word only**, with vowel marks |
| `back` | one word when possible, dont too much, its meaning, bahasa indonesia |
| `extra` | below |

`extra`:

```
Surah Adh-Dhariyat, verse 7
al-ḥubuk · root ح ب ك (to weave tightly)
Context: what the verse translation and / or a basic sentence using that vocab. let say if the vocab is "kitab" meaning: buku. the basic sentence would be "saya beli buku"
```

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

all in bahasa indonesia
