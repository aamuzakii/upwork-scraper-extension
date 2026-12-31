# Notes for AI agents

A personal browser extension that replaces social media scrolling with flashcards
and a to-do list. `README.md` explains the intention and every feature; read its
"Build and release" section before building anything.

## Adding cards and to-dos (the most common request)

Many sessions are opened only for this: the user pastes something they met and wants
it in the flashcards before it is forgotten. **It is data entry, not a code change**, and
needs no confirmation. Pick the file for the kind of text, then follow it:

| The message is… | Read |
|---|---|
| Chinese text, of any length, with or without an instruction | `docs/cards/chinese.md` |
| An English word, idiom or sentence heard, `F:` / `B:` pairs, or an Indonesian phrase | `docs/cards/english.md` |
| A business, marketing, GTM or SaaS term | `docs/cards/saas.md` |
| A software engineering term (code, tools, architecture) | `docs/cards/swe.md` |
| A security term (attacks, defences, login and secrets) | `docs/cards/cybersecurity.md` |
| Electricity, wiring at home, electronics, or an IoT part or project | `docs/cards/electrical.md` |
| An Arabic word from the Quran, or "Quranic vocab" | `docs/cards/quranic.md` |
| "Evaluate my cards", or anything about unclear or marked cards | `docs/cards/evaluate.md` |
| "Add to-do …" | `docs/cards/todo.md` |

Every one of them builds on `docs/cards/common.md`: read it first. If the kind is
unclear, ask. A new deck gets its own file here and a row in this table.

## "inbox": text sent from the laptop

The user cannot log in to Claude on their laptop, so they paste text for you into a
Google Doc titled **shared inbox**. When they say "inbox" or "check inbox", find it by
that title in their Google Drive (Drive connector, owned by the user) and read it.

- Newest text is at the bottom. Treat it like a pasted message: if it is card or to-do
  text, follow the table above. Ask before anything riskier than that.
- Old text may still be there. Skip what was already handled (for cards, check whether
  the card exists), and say what you added and what you skipped.
- This repo is public: never commit the doc's link or ID, or copy private text from it.

## Building: do not get this wrong

- **Code change for Chrome on the computer:** `yarn build`. It writes `dist/` and
  tells the user's Chrome to reload it (`scripts/reload-chrome.mjs`); the user then
  refreshes the tab. Do this after every code change.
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
- Commit directly to `master`, and always push right after committing (`git push`), without
  asking. This includes the "Release x.y" commit after `yarn release`. If the push is rejected, run
  `git pull --no-rebase` and push again.
- Keep features simple, and do not cut content the user gives for cards: long text
  goes in `extra` in full.
- Never put a Quran verse, or part of one, anywhere in this extension (cards, code,
  reminders). The user treats verses as sacred; a single word is fine.

## Code map

- `content/productivity-overlay.js`: the sheet and all card rendering. Its header
  documents the card and provider format. It knows nothing about the content.
- `content/providers/`: the decks. `mix.js` (default) rotates the others, `anki.js`
  has the flashcards and scheduler, `todo.js` the to-do list,
  `watch.js` the two video decks (rows of the `videos` table, `sql/videos*.sql`),
  `work.js` the money the hours left this week would earn (rates are in `service-worker.js`).
  The scheduler differs from Anki on purpose: read `docs/scheduler.md` before changing
  it or answering questions about it.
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
the deck list in the insert policy (`sql/anki-add.sql`, and the live database), and add
a file in `docs/cards/` with a row in the table above.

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
