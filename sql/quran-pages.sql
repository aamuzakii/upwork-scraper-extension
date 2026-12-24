-- The page counter on the overlay's Quran card: how many pages were read today.
--
-- Run once in the Supabase SQL editor. content/providers/quran.js calls
-- quran_pages_today() through the background script, with 0 to ask for the number
-- and 1 or -1 to change it.
--
-- One row a day, so there is nothing to reset: a new day has no row and counts as 0.
-- Earlier days stay, in case a history is wanted later. The days follow Indonesian
-- western time (Asia/Jakarta).
--
-- The public key can only read today's number and move it by one page per call. It
-- cannot see or change other days.
-- To undo: drop function public.quran_pages_today(integer); drop table public.quran_pages;

create table if not exists public.quran_pages (
  day date primary key,
  pages integer not null default 0 check (pages >= 0)
);

-- No policies: the table is only reached through the function below.
alter table public.quran_pages enable row level security;
revoke all on public.quran_pages from anon, authenticated;

create or replace function public.quran_pages_today(p_change integer default 0)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_day date := (now() at time zone 'Asia/Jakarta')::date;
  v_change integer := least(greatest(coalesce(p_change, 0), -1), 1);
  v_pages integer;
begin
  if v_change = 0 then
    select pages into v_pages from public.quran_pages where day = v_day;
    return coalesce(v_pages, 0);
  end if;

  insert into public.quran_pages (day, pages)
  values (v_day, greatest(v_change, 0))
  on conflict (day) do update
    set pages = greatest(public.quran_pages.pages + v_change, 0)
  returning pages into v_pages;
  return v_pages;
end;
$$;

revoke all on function public.quran_pages_today(integer) from public, authenticated;
grant execute on function public.quran_pages_today(integer) to anon;
