-- Lets the overlay's "?" button mark a card that makes no sense to the user.
--
-- Run this once in the Supabase SQL editor, after sql/anki-scheduling.sql and
-- before loading the extension version that has the button.
--
-- A marked card is not shown until someone has looked at it: split it into simpler
-- cards, reworded it, or removed it. docs/cards/evaluate.md says how. The UPDATE
-- policy from sql/anki-scheduling.sql already covers this column.

alter table public.anki_cards
  add column if not exists need_evaluate boolean not null default false;

-- See what is waiting:
--   select id, deck, front, back, extra from public.anki_cards
--   where need_evaluate and removed_at is null order by deck, id;
--
-- Put a card back as it is:
--   update public.anki_cards set need_evaluate = false where id = 123;
