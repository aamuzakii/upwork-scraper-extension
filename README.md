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
  - Threads: the whole site is hidden unless a flag in Supabase allows it.
  - YouTube: suggestions and Shorts shelves are hidden.
- **Work timer**: the extension icon shows how much of the week's work time is
  left.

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

## Build and load

Run `yarn build`, then load or reload the `dist/` directory as the unpacked Chrome extension.

## Firefox XPI

Run `yarn xpi`. It rebuilds `dist/`, validates it using Mozilla's `web-ext`,
and creates `web-ext-artifacts/upwork-spider-0.1.xpi`. It also verifies that
`manifest.json` is at the archive root and runs a ZIP integrity test.

This file is structurally valid but unsigned. Release and Beta Firefox reject
all unsigned add-ons (often with a misleading “appears to be corrupt” message).
For a permanently installable XPI, obtain AMO API credentials and run:

```sh
yarn web-ext sign --source-dir dist --channel=unlisted \
  --api-key="$AMO_JWT_ISSUER" --api-secret="$AMO_JWT_SECRET"
```

Mozilla returns the signed XPI in `web-ext-artifacts/`. The add-on ID in
`manifest.json` must remain unchanged for all future signed updates.

Run `yarn upload` to copy the most recently created `.xpi` in
`web-ext-artifacts/` to the `Extension` folder at the root of the configured
`aamzk` Google Drive remote.

## Productivity overlay

Right-click the extension icon to choose where the flashcard sheet shows: on
every website, or only on Google search results and news sites (the default). The
same choice is at the bottom of the "Add a flashcard" form, for Firefox on Android,
which has no right-click menu.
There is no way to turn it off. The news sites are the Indonesian ones listed in
`newsHosts` at the top of `content/productivity-overlay.js`; add a domain there
to cover another site. It hides only for a fullscreen video or a window too small
to hold it, and comes back by itself. 
The flashcards come from the Supabase table `anki_cards`. Its `deck` column is the
category, `Chinese` or `English`. To add a card, click the extension
icon (on Upwork and OLX, where a click runs the scraper, right-click it and choose
"Add a flashcard"), or add a row with `deck`, `front`, `back` and `extra`. The form
needs `sql/anki-add.sql`, which lets anyone with the publishable key add cards. For English that is the word or idiom, its meaning, and the
full sentence it was heard in. A new category is an entry in `CATEGORIES` in
`content/providers/anki.js` plus rows with that `deck`.

The default deck, Mix, alternates between the categories and shows the to-do list
every fifth card. Each category adds at most 10 new cards a day; reviews are not limited.
Run `sql/anki-categories.sql` once before loading this version.

Maximize, in the left corner, makes the sheet cover the whole page; Restore or
Escape brings it back.

The Remove button in the right corner takes a card out of the deck (two
clicks). It sets `removed_at` on the row rather than deleting it. Run
`sql/anki-remove.sql` once before loading this version; that file also shows how
to restore removed cards or delete them permanently.

On the Instagram, Facebook and LinkedIn home feeds the sheet replaces the page entirely:
the feed never loads and the card is the whole page.

Click the name at the top of the sheet to cycle through Mix, Chinese, English and
To-do; the choice is remembered. To-do lists every open row of the Supabase `todo` table with
a tick box. Run `sql/todo.sql` once to create the table,
then add to-dos in the Supabase table editor. Anyone with the publishable key can
read that table, so keep private things out of it.

## Threads productivity flag

Threads is hidden by default. The `threads_access` flag in Supabase is the
only thing that decides: enabled means Threads is shown, anything else means it
is hidden. Create the table and row once in the Supabase SQL editor:

```sql
create table public.extension_flags (
  key text primary key,
  enabled boolean not null default false
);

alter table public.extension_flags enable row level security;

create policy "public can read extension flags"
on public.extension_flags for select
to anon
using (true);

insert into public.extension_flags (key, enabled)
values ('threads_access', false)
on conflict (key) do nothing;
```

Toggle `enabled` to `true` to permit Threads. If the flag is missing or the
Supabase request fails, the site remains hidden.

## Rumah123 hydration timing

Rumah123 uses React hydration. Do not change the page DOM as soon as the content script loads: React can replace that early DOM, which makes injected controls disappear and may trigger React hydration error #418.

`content/rumah123.js` waits for the page `load` event and then waits one more second before it starts its observer or injects any controls. Keep this startup sequence when adding page UI or modifying listing elements.

If a future UI needs to run earlier, test it with a hard reload and confirm that it remains in the Elements panel after Rumah123 finishes rendering.
