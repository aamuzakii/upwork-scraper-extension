# Notes for AI agents

A personal browser extension that replaces social media scrolling with flashcards
and a to-do list. `README.md` explains the intention and every feature; read its
"Build and release" section before building anything.

## Adding cards and to-dos (the most common request)

Many sessions are opened only for this. The user hears a word or idiom, often from
native English-speaking colleagues, and wants it in the flashcards before it is
forgotten. The overlay then shows it while they browse, instead of a social media
feed. So be quick: **this is data entry, not a code change.** Do not edit files,
build, release or commit. The extension reads the new rows by itself.

Any of these means "add it to the live database now", without asking first:
`F:` / `B:` pairs, a pasted explanation, a bare word or idiom, a sentence that was
heard, or "add to Anki". "Add to-do ..." goes in the to-do table.

### Flashcards: table `public.anki_cards`

| Column | English | Chinese |
|---|---|---|
| `deck` | `English` | `Chinese` |
| `front` | the word or idiom, or an Indonesian phrase to translate | hanzi |
| `back` | short meaning, synonym or translation | pinyin with tone marks |
| `extra` | the full sentence that was heard, plus all other notes | part of speech and meaning, then every sentence it came from (see below) |

There is also a `SaaS` deck: business, marketing and GTM terms for someone starting from
zero. `front` is the term (`MRR`), `back` one plain sentence, `extra` a tiny example. Keep
these short; the user wants "nice to know", not lessons.

There is also a `Quranic` deck: single Arabic words from the Quran. `front` is **one
word only** (with vowel marks), `back` its meaning, `extra` three lines: the surah's name,
chapter number, verse number, total verses and Meccan/Medinan; the transliteration and
root; and "Context:", what the verse and the ones around it are about, in your own words. **Never put a whole verse, or a phrase of one, on any card or
anywhere in this extension**: the user treats verses as sacred (a phone goes to the
toilet), and a single word is not a verse.

Set only these four columns. The defaults make the card new and due. `deck` must be
spelled exactly like this, or the card never shows. Use English unless it is clearly
Chinese.

1. Split the message into cards. If the meaning is missing, write it yourself, to fit
   the sentence that was heard.
2. Keep `back` to one short line, because the overlay is small. **Put everything else
   the user wrote in `extra`, in full, with its line breaks.** Never summarize it or
   drop any of it.
3. A sentence that contains the answer goes in `extra`, not on the front. A front
   that ends in "..." is a fill-in-the-blank; keep it like that.
4. Replace names of colleagues, clients and companies with "a colleague" and so on.
   Anyone can read this table. Say that you did.
5. Insert with the Supabase MCP tool `execute_sql`. Dollar quotes avoid trouble with
   apostrophes:

```sql
insert into public.anki_cards (deck, front, back, extra)
select 'English', v.front, v.back, v.extra
from (values
  ($t$wholesale$t$, $t$completely; entirely$t$, $t$“We pick neither side wholesale.”$t$),
  ($t$synonym of immediately$t$, $t$instantly$t$, null)
) as v(front, back, extra)
where not exists (
  select 1 from public.anki_cards a
  where a.deck = 'English' and lower(a.front) = lower(v.front)
)
returning id, front, back, extra;
```

6. A card missing from the result already exists. Look it up. If the user gave new
   notes, add them to its `extra` and leave the scheduling columns alone, so that
   review progress is kept. If `removed_at` is set, the user removed it before; ask
   whether to bring it back.
7. Reply with a short table of what was added, and anything changed or skipped.

### Pasted Chinese text

The user often pastes Chinese they met in real life: an app message, a notice, a
document. Pasted Chinese with no instruction, or "add this to Anki", means: turn it into
cards in the `Chinese` deck.

- **Their level:** about 4 years of study, between HSK 4 and HSK 5. Most single words
  are known; **what loses them is the sentence**: formal written words, grammar
  patterns, and how the parts fit together. So the sentence matters more than the word.
- **Which words:** pick words at about HSK 4 and above, formal or written-style words
  (该, 其, 将, 仅, 无需, 如需, 现已…), and fixed patterns. Skip beginner words (电脑, 可能,
  了解…) unless the sentence uses them in an unusual way, and say which were skipped.
- **`front`:** the word or pattern, in simplified hanzi. **`back`:** pinyin with tone
  marks, nothing else.
- **`extra`:** part of speech and meaning on the first line. Then, after a blank line,
  **every pasted sentence the word appears in, in full**, in quotes, each followed by an
  English translation on the next line. For formal words and grammar, add one short
  line on how it works in that sentence (e.g. `将 = 把: 将该工具设为… = set that tool to …`).
  Never cut the sentence.
- **Duplicates:** if the word is already in the deck, add the new sentence to its
  `extra` and keep its scheduling, as in step 6 above.
- Names of people or companies in the sentence follow rule 4. Product names that appear
  in an interface message (Claude, GitHub) can stay.

### To-dos: table `public.todo`

`insert into public.todo (title, notes) values ('Cooking', null) returning id, title;`
`notes` is optional, and a full `https://` link in it is clickable. Anyone can read this table too.

### If the Supabase tools are missing

The server is in `.mcp.json`. Ask the user to type `/mcp`, choose **supabase** and
log in. A database call may also wait for the user to approve it and cancel itself
after about two minutes; if so, nothing was saved, so send it again. Do not work
around this with the publishable key.

## Building: do not get this wrong

- **Code change for Chrome on the computer:** `yarn build`. It writes `dist/`, which
  the user reloads in `chrome://extensions`. Do this after every code change.
- **Release for Firefox on the phone:** commit, then `yarn release && yarn upload`.
  It raises the version, gets it signed by Mozilla and puts it on Google Drive.
  Only release when asked: each one uses up a version number for good.
- **Never give the user the output of `yarn xpi`.** It is unsigned and will not
  install. Do not fall back to it when `yarn release` fails.
- Do not raise the version by hand; `yarn release` does it.
- Keys are in `.env`, which Git ignores. Never print, commit or ask for them in chat.

## Working with the user

- Messages are often dictated, so expect misheard words ("super base" is Supabase,
  "cloud.md" is CLAUDE.md). Go by the meaning.
- Commit directly to `master`. Do not push unless asked.
- Keep features simple, and do not cut content the user gives for cards: long text
  goes in `extra` in full.

## Code map

- `content/productivity-overlay.js`: the sheet and all card rendering. Its header
  documents the card and provider format. It knows nothing about the content.
- `content/providers/`: the decks. `mix.js` (default) rotates the others, `anki.js`
  has the flashcards and scheduler, `todo.js` the to-do list.
- `content/supabase-request.js` and `supabaseRequest()` in `service-worker.js`: the
  only way the overlay talks to Supabase. A new table or method must be added to
  `SUPABASE_ALLOWED` there.
- `content/add-card.js`: the "Add a flashcard" form, opened from the icon.
- `content/*-blocker.js` and `focus-page.js`: replace a feed with a full-page card
  through `pin()`.
- `service-worker.js`: the icon. A left click runs the scraper on Upwork and OLX and
  opens the form elsewhere, so do not add a `default_popup`; it would disable both.
- Property and car scripts (OLX, Pinhome, Rumah123, Marketplace) are seasonal and
  unused for now. Keep them, and leave them alone unless asked.

Content scripts are classic scripts: no `import`, and their order in `manifest.json`
matters. Only `rumah123.js` is bundled.

To add a flashcard category, change `CATEGORIES` in `content/providers/anki.js` and
the deck list in the insert policy (`sql/anki-add.sql`, and the live database).

## Chrome and Firefox

It must work in both, and passing in Chrome proves little about the phone:

- Content scripts must not `fetch` other servers. Firefox applies the page's
  Content-Security-Policy to them.
- Firefox for Android has no `contextMenus`. An unguarded use crashes the whole
  background script.

## Supabase

- The database is live and holds the user's real cards and review progress. The
  `supabase` MCP server in `.mcp.json` can change it. Ask before deleting rows or
  widening what `anon` may do.
- The publishable key is in this public repo, so anything `anon` can do, anyone can
  do. Never store private data in these tables.
- Each schema change goes in `sql/` and is also applied to the live database. Apply it
  before the user loads code that needs it.
- Remove a card by setting `removed_at`, not by deleting the row.

## Checking a change

There is no test suite. Run `yarn build`, then `yarn web-ext lint --source-dir dist`,
which should report 0 errors. For behaviour, load `dist/` in headless Chrome with
`--remote-debugging-pipe --enable-unsafe-extension-debugging` and the CDP command
`Extensions.loadUnpacked`. Answer Supabase requests from a local fake server
(`--host-resolver-rules`), so that tests never touch the real cards. The sheet does not
open on `localhost` or other sites in `CONFIG.quietHosts`, so test on another host name. Try the normal
sheet, a short window, and a blocked feed such as `instagram.com`.

If something was not tested in real Firefox, tell the user so.
