# Chinese deck

The user pastes Chinese they met in real life: an app message, a notice, a document.
Pasted Chinese with no instruction, or "add this to Anki", means: turn it into a
card in the `Chinese` deck.

Read `common.md` first.

## The user's level

About 4 years of study, between HSK 4 and HSK 5. Most single words are known; **what
loses them is the sentence**: formal written words, grammar patterns, and how the parts
fit together. So the sentence matters more than the word.

## Which word

- **A pasted sentence with no word named: make one card.** The user often pastes a full
  sentence they did not understand. Guess the one word or pattern they most likely do
  not know: the hardest in it, for their level. Do not ask which.
- Make a second card only if another word is just as hard and the sentence cannot be
  understood without it. A long text of several sentences may give more, but at most
  one per sentence.
- If the user names the words, use exactly those.
- **A message with a vocabulary list: one card per word in the list**, even if it says
  "make an Anki card" or lays out the sentence as `Front` / `Back`. Include the easy
  words too. The sentence and its translation go in the `extra` of every card, as
  below; do not make a card with the whole sentence on the front.
- Prefer words at about HSK 5 and above, formal or written-style words (该, 其, 将, 仅,
  无需, 如需, 现已…), and fixed patterns. Never a beginner word (电脑, 可能, 了解…)
  unless the sentence uses it in an unusual way.
- If the hardest word already has a card, add the new sentence to its `extra`
  (rule 5 in `common.md`) instead of picking an easier word.
- In the reply, name the word picked, so that the user can ask for another.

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
   quotes, each followed by its full English translation on the next line. Use the
   exact sentence the user pasted, because it is where they met the word: never cut,
   reword or replace it with one of your own.
3. For formal words and grammar, one short line on how it works in that sentence, e.g.
   `将 = 把: 将该工具设为… = set that tool to …`.

Example: the user pastes only `您的账单已逾期，请尽快缴纳滞纳金，以免影响信用记录。`
The hardest word is 滞纳金, so there is one card:

- `front`: `滞纳金`
- `back`: `zhìnàjīn`
- `extra`:

```
n. · late payment fee; overdue fine

“您的账单已逾期，请尽快缴纳滞纳金，以免影响信用记录。”
Your bill is overdue. Please pay the late fee as soon as possible, so that your credit record is not affected.
```

Another `extra`, for 询问:

```
v. · to ask; to inquire

“如需让 Claude 在使用某个工具前先询问您，请在连接器设置中将该工具设为“始终询问”。”
If you want Claude to ask you before using a particular tool, set that tool to "Always ask" in the connector settings.
```

Product names in an interface message (Claude, GitHub) can stay; people and companies
follow the name rule in `common.md`.
