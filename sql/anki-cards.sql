-- Anki cards for the productivity overlay.
--
-- The overlay only ever reads this table: it selects a deck and shows one card.
-- Every write happens from scripts/import-anki.mjs, which runs locally with the
-- service_role key. That key is never shipped in the extension.
--
-- RLS is enabled with a public SELECT policy, matching extension_flags. The
-- publishable key is baked into the extension and lives in the repo, so treat
-- every row here as public. Do not put private notes in this table.

create table if not exists public.anki_cards (
  id bigint generated always as identity primary key,
  deck text not null default 'default',
  front text not null,
  back text,
  extra text,
  tags text[] not null default '{}',
  -- Reserved for the media path. Holds media filenames exactly as they appear
  -- in Anki ([sound:foo.mp3] -> foo.mp3), not URLs. Nothing reads this yet; when
  -- media rendering lands it becomes a lookup into a Storage bucket.
  media text[] not null default '{}',
  created_at timestamptz not null default now()
);

-- The overlay always filters by deck, so keep that cheap.
create index if not exists anki_cards_deck_idx on public.anki_cards (deck);

alter table public.anki_cards enable row level security;

drop policy if exists "public can read anki cards" on public.anki_cards;
create policy "public can read anki cards"
on public.anki_cards for select
to anon
using (true);
