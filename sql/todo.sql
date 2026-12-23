-- To-do list for the productivity overlay (content/providers/todo.js).
--
-- Run this once in the Supabase SQL editor, then sql/todo-add.sql, which lets the
-- overlay add to-dos. They can also be added as rows in the table editor: only
-- `title` is needed.
--
-- WARNING: the extension reads this with the publishable key, which is in the
-- repo and in the extension. Anyone who has that key can read every row here and
-- tick rows off. Do not put anything private in it.

create table if not exists public.todo (
  id bigint generated always as identity primary key,
  title text not null,
  notes text,
  -- null = still to do. Set by the overlay's Done button.
  done_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.todo enable row level security;

-- The extension may read open and done rows, and change done_at only. It cannot
-- reword or delete a to-do. Adding is allowed by sql/todo-add.sql.
revoke all on public.todo from anon;
grant select on public.todo to anon;
grant update (done_at) on public.todo to anon;

drop policy if exists "anon read todo" on public.todo;
create policy "anon read todo"
  on public.todo for select
  to anon using (true);

drop policy if exists "anon tick off todo" on public.todo;
create policy "anon tick off todo"
  on public.todo for update
  to anon using (true) with check (true);

-- Add one:
--   insert into public.todo (title, notes) values ('Pay the electricity bill', 'Before the 20th');
--
-- Put a finished one back:
--   update public.todo set done_at = null where id = 123;
--
-- Clear out finished ones:
--   delete from public.todo where done_at is not null;
