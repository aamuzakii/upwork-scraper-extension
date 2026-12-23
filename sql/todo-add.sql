-- Lets the "+ To-do" button in the overlay add to-dos.
--
-- Run this once in the Supabase SQL editor, after sql/todo.sql.
--
-- WARNING: the extension uses the publishable key, which is in the repo and in
-- the extension. After this, anyone who has that key can add to-dos. The limits
-- below keep each one small, but not how many there are.
-- To undo: drop policy "anon add todo" on public.todo;

-- Only the text. The rest comes from the column defaults, so it starts open.
revoke insert on public.todo from anon;
grant insert (title, notes) on public.todo to anon;

drop policy if exists "anon add todo" on public.todo;
create policy "anon add todo"
  on public.todo for insert
  to anon with check (
    char_length(title) between 1 and 200
    and char_length(coalesce(notes, '')) <= 2000
  );
