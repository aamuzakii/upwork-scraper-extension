-- Threads: 10 minutes a day, shared by every device.
--
-- Run once in the Supabase SQL editor. content/threads.js calls
-- threads_usage_today() through the background script:
--   - with p_add_seconds = 0 when a Threads page opens, to ask how much is left;
--   - every 30 seconds Threads is on screen, with p_add_seconds = 30.
-- The extension_flags row threads_access = true still opens Threads without a limit.
--
-- The days follow Indonesian western time (Asia/Jakarta), so the minutes reset at
-- midnight WIB. The public key can only add up to 60 seconds per call, never take
-- time away: the worst anyone with the key can do is use up the minutes.

create table if not exists public.threads_usage (
  day date primary key,
  seconds integer not null default 0 check (seconds >= 0)
);

-- No policies: the table is only reached through the function below.
alter table public.threads_usage enable row level security;
revoke all on public.threads_usage from anon, authenticated;

create or replace function public.threads_usage_today(p_add_seconds integer default 0)
returns json
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_limit constant integer := 600; -- 10 minutes
  v_day date := (now() at time zone 'Asia/Jakarta')::date;
  v_add integer := least(greatest(coalesce(p_add_seconds, 0), 0), 60);
  v_used integer;
begin
  insert into public.threads_usage (day, seconds)
  values (v_day, v_add)
  on conflict (day) do update
    set seconds = public.threads_usage.seconds + excluded.seconds
  returning seconds into v_used;

  return json_build_object(
    'used_seconds', v_used,
    'limit_seconds', v_limit,
    'is_already_10_minutes_today', v_used >= v_limit
  );
end;
$$;

revoke all on function public.threads_usage_today(integer) from public;
grant execute on function public.threads_usage_today(integer) to anon;
