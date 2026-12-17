-- Scheduling for anki_cards: turns the deck into a real spaced-repetition deck.
--
-- Run this once in the Supabase SQL editor, after sql/anki-cards.sql.
--
-- The card content (front/back/extra) is still filled in by hand from the
-- Supabase table editor; this adds only the scheduling state the extension
-- reads and writes. Every graded review is a PATCH of these columns, so the anon
-- role needs UPDATE, which sql/anki-cards.sql did not grant (it only allowed
-- SELECT).
--
-- `due_at` is the single source of truth: a card is due when due_at is null
-- (never studied) or in the past. The other columns are what the scheduler
-- needs to compute the next due_at.

alter table public.anki_cards
  -- 'new' | 'learning' | 'review' | 'relearn'
  add column if not exists state            text             not null default 'new',
  -- Position inside the learning steps while state is 'learning'.
  add column if not exists step             integer          not null default 0,
  -- When the card next becomes due. null = brand new, due immediately.
  add column if not exists due_at           timestamptz,
  -- Current inter-review interval in days (kept as a float; due_at is the
  -- authority, this is the scheduler's memory of how long the gap was).
  add column if not exists interval_days    double precision not null default 0,
  -- SM-2 ease factor. Starts at 2.5, clamped to [1.3, 3.0].
  add column if not exists ease             double precision not null default 2.5,
  -- Times this card has been reviewed.
  add column if not exists reps             integer          not null default 0,
  -- Times a review card was forgotten (pressed Again).
  add column if not exists lapses           integer          not null default 0,
  add column if not exists last_reviewed_at timestamptz;

-- The provider always picks the earliest-due card in a deck.
create index if not exists anki_cards_due_idx
  on public.anki_cards (deck, due_at);

-- Grading writes back from the extension (anon / publishable key).
drop policy if exists "anon update anki cards" on public.anki_cards;
create policy "anon update anki cards"
  on public.anki_cards for update
  to anon using (true) with check (true);

-- Handy when filling cards by hand: the next cards that will come up.
--   select id, front, due_at, state, interval_days
--   from anki_cards
--   where deck = 'Chinese'
--   order by due_at nulls first
--   limit 20;
