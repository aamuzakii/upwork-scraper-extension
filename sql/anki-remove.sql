-- Lets the overlay's Remove button take a card out of the deck.
--
-- Run this once in the Supabase SQL editor, after sql/anki-scheduling.sql and
-- before loading the extension version that has the Remove button.
--
-- A removed card keeps its row and gets a timestamp. That makes removal
-- undoable, keeps the HSK SQL files from inserting the word again, and needs no
-- anon DELETE policy: the UPDATE policy from sql/anki-scheduling.sql covers it.

alter table public.anki_cards
  -- null = in the deck. Set = removed, never shown.
  add column if not exists removed_at timestamptz;

-- See what has been removed:
--   select id, front, back, removed_at from public.anki_cards
--   where removed_at is not null order by removed_at desc;
--
-- Put a card back:
--   update public.anki_cards set removed_at = null where id = 123;
--
-- Really delete the removed cards:
--   delete from public.anki_cards where removed_at is not null;
