-- Categories for anki_cards: every subject is a `deck` in the one table.
--
-- Run this once in the Supabase SQL editor, after sql/anki-remove.sql. The
-- extension shows the decks listed in CATEGORIES in content/providers/anki.js.

alter table public.anki_cards
  -- When the card was studied for the first time. The overlay counts today's to
  -- limit how many new cards each category adds per day.
  add column if not exists introduced_at timestamptz;

-- The first deck was just called "Anki"; it holds the Chinese cards.
update public.anki_cards set deck = 'Chinese' where deck = 'Anki';

-- The pattern for an English card: the word or idiom on the front, its meaning on
-- the back, and in extra the full sentence it was heard in.
insert into public.anki_cards (deck, front, back, extra)
select 'English', 'wholesale', 'completely; entirely, without picking out parts',
       '“We pick neither side wholesale.” (We don''t accept all of either side.)'
where not exists (
  select 1 from public.anki_cards where deck = 'English' and front = 'wholesale'
);
