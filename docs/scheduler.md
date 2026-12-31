# How our flashcard scheduler differs from Anki

The code is in `content/providers/anki.js`: `scheduleNext()` decides when a card comes
back, and `pickCard()` decides which card is shown now. Update this file when either
changes.

## Why it differs

The flashcards replace scrolling, so they compete with social media. The user found
strict Anki boring: words they already knew kept coming back while hundreds of new ones
waited, and they were afraid they would stop using it. So we **favour exploring new
words over perfect recall**. Do not "fix" this back to Anki's rules unless asked.

## What is the same

This follows classic Anki (SM-2), not the newer FSRS.

- Four grades: Again, Hard, Good, Easy.
- A short learning step for cards you miss, then growing gaps in days.
- Good multiplies the gap by the card's ease, which starts at 2.5. Hard multiplies it
  by 1.2.
- Again and Hard lower the ease, Easy raises it.
- Forgetting a learned card sends it to relearning.

## What is different

| | Anki default | Ours | Constant |
|---|---|---|---|
| Next card | All of today's due reviews, with a few new cards mixed in | 85% of turns show a new card, even when reviews are waiting | `NEW_SHARE` |
| Order of new cards | Oldest first | Random | in `pickCard()` |
| Easy | 4 days on a new card | At least 30 days, on any card | `EASY_INTERVAL_DAYS` |
| Good on a new card | 10 minutes, then 1 day | Straight to 3 days | in `scheduleNext()`, `GRADUATING_INTERVAL_DAYS` |
| Again or Hard on a new card | 1 to 6 minutes, then the 10 minute step | 10 minutes, then Good gives 3 days | `LEARNING_STEPS_MIN` |
| New cards a day | 20 per deck | 30 per category | `NEW_PER_DAY` |
| After forgetting | The gap restarts at 1 day | The old gap comes back | in `scheduleNext()` |

If new cards or reviews run out, the other kind fills in. So a category with no new cards
left shows only reviews, whatever `NEW_SHARE` is; the cure is adding cards.

Until 31 December 2026, `NEW_SHARE` was 0.7 and Good on a new card came back after an hour
first. Most of the waiting reviews were cards in those short steps, which felt repetitive.

### Easy, explained

Easy sets how long a word stays away. For a new word the user already knows:

| | Anki | Ours |
|---|---|---|
| Press Easy | back in 4 days | back in 30 days |
| Then Good each time | 10 days, 25, 62 | about 80 days, 211 |

Anki is cautious: it may have been a guess, so it checks soon. Ours believes the user.

It is "at least" 30 because a word with a long gap gets a longer one: the gap is
multiplied by ease × 1.3, and 30 is used if that is less. A word at 4 days goes to 30;
one at 40 days goes to 130.

What each button is for:

- **Again / Hard**: I forgot it, or nearly did.
- **Good**: I got it, but remind me.
- **Easy**: I know this, stop showing it.
- **Remove**: never show it again.
- **?**: I do not understand this card at all. It is hidden, with its schedule untouched,
  until it is split, reworded or removed (`need_evaluate`, see `docs/cards/evaluate.md`).

## The price

Reviews can come late and pile up, so more words are forgotten than with real Anki.

- Forgetting too much: lower `NEW_SHARE` to 0.7, or give Good on a new card its one-hour check back.
- Still repetitive: raise it to 0.95, and check that the category still has new cards.
