# Upwork Spider extension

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
every website, or only on Google search results and news sites (the default).
There is no way to turn it off. The news sites are the Indonesian ones listed in
`newsHosts` at the top of `content/productivity-overlay.js`; add a domain there
to cover another site. The sheet sits at the bottom of the page and shows the Anki deck stored in Supabase (`anki_cards`, deck = "Anki"). It hides only for a
fullscreen video or a window too small to hold it, and comes back by itself.

The Remove button in the sheet's corner takes a card out of the deck (two
clicks). It sets `removed_at` on the row rather than deleting it. Run
`sql/anki-remove.sql` once before loading this version; that file also shows how
to restore removed cards or delete them permanently.

On the Instagram and Facebook home feeds the sheet replaces the page entirely:
the feed never loads and the card is the whole page.

Click the name at the top of the sheet to switch between Anki and To-do; the
choice is remembered. To-do shows one open row of the Supabase `todo` table at a
time, with Done and Later buttons. Run `sql/todo.sql` once to create the table,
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
