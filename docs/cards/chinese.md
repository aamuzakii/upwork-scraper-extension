# Chinese deck

The user pastes Chinese they met in real life: an app message, a notice, a document.
Pasted Chinese with no instruction, or "add this to Anki", means: turn it into cards in
the `Chinese` deck.

Read `common.md` first.

## The user's level

About 4 years of study, between HSK 4 and HSK 5. Most single words are known; **what
loses them is the sentence**: formal written words, grammar patterns, and how the parts
fit together. So the sentence matters more than the word.

## Which words

- Pick words at about HSK 4 and above, formal or written-style words (该, 其, 将, 仅,
  无需, 如需, 现已…), and fixed patterns.
- Skip beginner words (电脑, 可能, 了解…) unless the sentence uses them in an unusual
  way, and say which were skipped.

## The card

| Column | Content |
|---|---|
| `deck` | `Chinese` |
| `front` | the word or pattern, in simplified hanzi |
| `back` | pinyin with tone marks, nothing else |
| `extra` | see below |

`extra`:

1. Part of speech and meaning, e.g. `v. · to carry out; to execute`.
2. A blank line, then **every pasted sentence the word appears in, in full**, in
   quotes, each followed by an English translation on the next line. Never cut the
   sentence.
3. For formal words and grammar, one short line on how it works in that sentence, e.g.
   `将 = 把: 将该工具设为… = set that tool to …`.

```
v. · to ask; to inquire

“如需让 Claude 在使用某个工具前先询问您，请在连接器设置中将该工具设为“始终询问”。”
If you want Claude to ask you before using a particular tool, set that tool to "Always ask" in the connector settings.
```

Product names in an interface message (Claude, GitHub) can stay; people and companies
follow the name rule in `common.md`.
