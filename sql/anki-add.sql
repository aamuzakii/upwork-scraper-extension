-- Lets the extension's "Add a flashcard" form add cards.
--
-- Run this once in the Supabase SQL editor, after sql/anki-categories.sql.
--
-- WARNING: the extension uses the publishable key, which is in the repo and in
-- the extension. After this, anyone who has that key can add cards. The limits
-- below keep each one small and in a known category, but not how many there are.
-- To undo: drop policy "anon add anki cards" on public.anki_cards;

-- Only the text of a card. The schedule starts from the column defaults.
revoke insert on public.anki_cards from anon;
grant insert (deck, front, back, extra) on public.anki_cards to anon;

drop policy if exists "anon add anki cards" on public.anki_cards;
create policy "anon add anki cards"
  on public.anki_cards for insert
  to anon with check (
    deck in ('Chinese', 'English', 'SaaS', 'Quranic', 'SWE', 'Cybersecurity', 'Electrical')  -- CATEGORIES in content/providers/anki.js
    and char_length(front) between 1 and 200
    and char_length(back) between 1 and 500
    and char_length(coalesce(extra, '')) <= 2000
  );
