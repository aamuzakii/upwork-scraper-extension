# Upwork Spider extension

A browser extension for my own productivity. The name is historical: it began as
an Upwork job scraper. What I use every day now is the productivity part.

## Why this exists

I want to be really productive, and I want social media scrolling out of my life.
Blocking the feeds is the easy half. The harder half is that after coding all day
I get a bit burnt out, and then I need some dopamine from somewhere.

So the goal is not zero dopamine, it is **high-quality dopamine**. When I reach
for a feed, I should land on something that is fun and also leaves me better off.

### What counts as high-quality dopamine for me

| Source | Why it works for me | Status |
|---|---|---|
| Chinese | Hanzi are really interesting | Working: Chinese deck with HSK 4–6 words |
| My to-do list | Some of it is fun, I just forget it is there | Working: To-do deck |
| Native-level English | I want to speak like a native, starting with the idioms my colleagues use | Working: English deck |
| English news | Part of learning English: US politicians are hilarious to watch, and I pick up the expressions they use every day | Idea |
| SaaS and GTM | I want to become a solo SaaS founder or a GTM engineer, starting from zero in marketing | Working: SaaS deck |
| Software engineering | Terms I meet at work and in code | Working: SWE deck |
| Cybersecurity | Security terms a web developer should know | Working: Cybersecurity deck |
| Electricity and IoT | Handle electrical things at home, and one day build a cat and mouse repeller | Working: Electrical deck |
| IT certification | Learning that also helps my work | Idea |
| Quranic Arabic | I want to learn it | Idea |

### Principles

- **Replace, don't just block.** A blocked feed should turn into something worth
  looking at, not an empty page.
- **Keep it small.** One card at a time. If learning becomes a pile of work, I
  will get bored and burnt out by that too.
- **No off switch.** The overlay can show in fewer places, but never nowhere.
- **Easy to extend.** Each source of good dopamine is its own deck, so a new one
  is a new file and not a rewrite.

## What is inside

### Daily: productivity

- **Productivity overlay**: a sheet at the bottom of the page showing one card
  at a time. See [Productivity overlay](#productivity-overlay).
- **Feed blockers**
  - Facebook, Instagram and LinkedIn: the home feed becomes a full-page card. The
    rest of each site still works.
  - TikTok: banned entirely. Every page becomes the full-page card.
  - Threads: the whole site is hidden unless a flag in Supabase allows it.
  - YouTube: suggestions and Shorts shelves are hidden. The sheet waits 30 seconds after
    each page load, so the playback speed can be set first; refresh to get 30 more.
- **Work timer**: the extension icon shows how much of the week's work time is
  left. The Work deck shows what those hours are worth.

### Seasonal: property and cars

Automation from when I was looking at property and cars. I don't use it now, but I
may again, so it stays.

- **Property**: OLX, Pinhome and Rumah123
- **Cars**: OLX and Facebook Marketplace

These filter listings on the page, and most also save them to Supabase. The sites
change their markup often, so expect to fix selectors when picking this up again.

### Other

- **Upwork scraper**: click the extension icon on an Upwork job list to save the
  jobs.
- **Quora**: adds a Hide button to posts on profile pages.

## Adding a deck

1. Create `content/providers/<name>.js` and call
   `productivityOverlay.registerProvider()`. `content/providers/todo.js` is a
   small example, and the top of `content/productivity-overlay.js` documents the
   card format.
2. Add the file to `manifest.json`, after `content/productivity-overlay.js`.
3. If it needs a table, put the SQL in `sql/`.
4. Run `yarn build` and reload the extension.

## Build and release

> **Read this before building, especially if you are an AI assistant.**
> For the phone, the only correct command is `yarn release && yarn upload`.
> **Do not use `yarn xpi` for the phone.** It makes an unsigned file that normal
> Firefox refuses to install. This mistake has already been made once.

| Goal | Command | Result |
|---|---|---|
| Use it in Chrome on the computer | `yarn build` | `dist/`, loaded as an unpacked extension |
| Use it in Firefox on the phone | `yarn release && yarn upload` | Signed `beaf827172874fb7b04c-<version>.xpi` on Google Drive |
| Check the package only | `yarn xpi` | Unsigned `upwork-spider-0.1.xpi`. **Not installable** |
| Old Chrome package | `yarn chrome` | `.crx`. No longer used |

### Chrome on the computer

1. Run `yarn build`.
2. The first time only: in `chrome://extensions`, load `dist/` as an unpacked
   extension. After that, `yarn build` makes Chrome reload it
   (`scripts/reload-chrome.mjs`). It also works if the project folder was loaded
   instead. `yarn reload` is the same command under another name.
3. Refresh the tabs that are already open.

Load `dist/`, not the project folder. Day-to-day changes need only this; do a
release when the phone should get them.

### Firefox on the phone

Commit your changes first, then run:

```sh
yarn release && yarn upload
```

- `yarn release` raises the last part of the version in `manifest.json`, builds, and
  has Mozilla sign the result. **Do not raise the version by hand.**
- `yarn upload` copies the newest `.xpi` in `web-ext-artifacts/` to **My Drive >
  Extension** (rclone remote `aamzk`). Never run it after a failed release, because
  it would upload an older file.

Afterwards, commit `manifest.json` and the new `.xpi`.

On the phone, download the file from Drive. In Firefox, open Settings > About
Firefox and tap the logo five times, then use Settings > Install extension from
file.

### Signing keys

`yarn release` needs a `.env` file in the project folder:

```sh
AMO_API_KEY=<JWT issuer>
AMO_API_SECRET=<JWT secret>
```

Get them from <https://addons.mozilla.org/developers/addon/api/key/>, using the
Mozilla account that signed the earlier versions. Git ignores `.env`, so a new clone
does not have it. Never commit the keys or paste them into a chat.

The `upwork-scraper-extension.pem` and `.crx` files next to this folder are for
Chrome. They cannot sign an XPI.

### When it fails

| Problem | Fix |
|---|---|
| `Missing AMO_API_KEY or AMO_API_SECRET` | Create `.env` as above. Do not fall back to `yarn xpi`. |
| `Please read and accept our Firefox Add-on Distribution Agreement` | The owner must accept it on the API key page above. |
| Signing failed after `Version bumped to ...` | Run `git checkout manifest.json` before trying again, or a version number is skipped. This also drops any uncommitted change in that file. |
| The version already exists | Mozilla signs each version only once. Check the highest one in the Drive folder; releases may have been made on another computer. |
| `invalid_grant` or `couldn't fetch token` from rclone | Run `rclone config reconnect aamzk:` and log in again. |

### Chrome and Firefox differ

Working in Chrome does not prove it works on the phone:

- **Requests:** in Firefox, a content script's `fetch` must obey the page's
  Content-Security-Policy, so it fails on sites like Facebook. Send it through the
  background script, as `content/supabase-request.js` does.
- **Menus:** Firefox for Android has no `contextMenus`. Use `chrome.contextMenus?.`
  and offer another way to reach the same thing.
- **Add-on ID:** never change `browser_specific_settings.gecko.id` in
  `manifest.json`, or updates no longer replace the installed version.

## Productivity overlay

Right-click the extension icon to choose where the flashcard sheet shows: on
every website, or only on Google search results and distracting sites (the default). The
same choice is under "Settings", below the "Add a flashcard" form, for Firefox on Android,
which has no right-click menu.
There is no way to turn it off. The distracting sites (social media, short videos,
online stories and Indonesian news) are listed in `distractionHosts` at the
top of `content/productivity-overlay.js`, and serious sites where it never opens (work,
AI tools, government, banks, shopping) in `quietHosts`; add a domain there
to cover another site. It hides only for a fullscreen video or a window too small
to hold it, and comes back by itself. 
The flashcards come from the Supabase table `anki_cards`. Its `deck` column is the
category, such as `Chinese` or `English`. To add a card, press
**+ Card** at the top of the sheet or click the extension icon (on Upwork and OLX, where a click runs the scraper, right-click it and choose
"Add a flashcard"), or add a row with `deck`, `front`, `back` and `extra`. The form
needs `sql/anki-add.sql`, which lets anyone with the publishable key add cards. For English that is the word or idiom, its meaning, and the
full sentence it was heard in. A new category is an entry in `CATEGORIES` in
`content/providers/anki.js` plus rows with that `deck`.

The default deck, Mix, alternates between the categories and shows the to-do list,
the Quran reminder and the zikr reminder once every 32 cards each. About 85% of flashcards are new ones, picked at random, and the rest are
reviews, so it does not keep repeating the same words. **Easy** puts a card away for at
least a month. Each category adds at most 30 new cards a day. The numbers are constants in
`content/providers/anki.js`.
Run `sql/anki-categories.sql` once before loading this version.

Backticks in a card draw a box around code, a command or an error message: `` `git stash` ``
inside a sentence, or a block between two lines of ```` ``` ````, which keeps its spacing.

The Quran reminder has a counter for the pages read today, with a minus and a plus
button. It starts at 0 each day (WIB) and is shared by all devices. Run
`sql/quran-pages.sql` once before loading this version.

The Work deck shows how much more you earn if you finish this week's hours, and
something that money could buy. It comes every 16th card in Mix, until the week's hours
are done. The hourly rate and the USD to IDR rate are constants at the top of
`service-worker.js`; the things and their rough prices are in `content/providers/work.js`.

The square icon in the left corner makes the sheet cover the whole page; the same icon or
Escape brings it back.

The bin icon in the right corner takes a card out of the deck (two
clicks). It sets `removed_at` on the row rather than deleting it. Run
`sql/anki-remove.sql` once before loading this version; that file also shows how
to restore removed cards or delete them permanently.

The question mark icon is for a card you do not understand at all. One click sets
`need_evaluate` on the row and hides the card until it has been split into simpler cards,
reworded or removed: ask Claude to "evaluate my cards". Run `sql/anki-need-evaluate.sql`
once before loading this version.

The pencil icon next to it opens the add form filled in with the
flashcard, to change its wording. Its schedule stays as it is. There is no undo.

On the Instagram, Facebook and LinkedIn home feeds, and on every TikTok page, the sheet
replaces the page entirely:
the feed never loads and the card is the whole page.

Click the name at the top of the sheet to cycle through Mix, Chinese, English, SaaS and
To-do; the choice is remembered. To-do lists every open row of the Supabase `todo` table with
a tick box. The **+ To-do** button in the left corner of the sheet, there on
every deck, adds one. Run `sql/todo.sql` once to create the table, then `sql/todo-add.sql`
to let that button save. Anyone with the publishable key can read and add to that table, so keep private things out of it.

Two decks offer videos from the Supabase table `videos`, set up by `sql/videos.sql`:
**Watch** (`category` = `english`) and **Lectures** (`lecture`, religious lectures). In Mix
Watch and Lectures each get one card in 64 (about 1.6%). Add a video as a row; no release is
needed. Each deck keeps offering the same video, in case you only watched half, until you
press **Finished** (`watched_at`, never shown again; needs `sql/videos-watched.sql`),
**Skip** (another one now, this one may come back) or Remove (`removed_at`, not
interesting). **Later**, only in Mix, moves on and keeps the video. Finished and Remove
count on every device; the video on offer is remembered per device.
Your own MP4s, in the Storage bucket of `sql/overlay-videos.sql`, also play in Watch.

## Threads: 10 minutes a day

Threads gets **10 minutes a day in total, shared by every device**, counted only while a
Threads tab is on screen. After that, or if Supabase cannot be reached, the page becomes
the full-page flashcard. The minutes reset at midnight, Indonesian western time (WIB).

- The time is kept in Supabase by `threads_usage_today()`, set up by
  `sql/threads-daily-limit.sql`. The public key can only add time, never take it away.
- The `threads_access` row in `extension_flags` still overrides it: `enabled = true`
  opens Threads with no limit. Set it in the Supabase table editor.
- To see today's minutes: `select * from public.threads_usage order by day desc;`

## Rumah123 hydration timing

Rumah123 uses React hydration. Do not change the page DOM as soon as the content script loads: React can replace that early DOM, which makes injected controls disappear and may trigger React hydration error #418.

`content/rumah123.js` waits for the page `load` event and then waits one more second before it starts its observer or injects any controls. Keep this startup sequence when adding page UI or modifying listing elements.

If a future UI needs to run earlier, test it with a hard reload and confirm that it remains in the Elements panel after Rumah123 finishes rendering.
