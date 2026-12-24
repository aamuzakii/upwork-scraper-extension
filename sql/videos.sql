-- YouTube videos for the overlay's two video decks (content/providers/watch.js):
-- category 'english' is Watch, 'lecture' is Lectures (religious lectures).
--
-- Run this once in the Supabase SQL editor. Add a video as a row; `id` is the part
-- after "v=" in its YouTube link. No code change or release is needed.
--
-- The overlay's Remove button sets removed_at, on every device. To bring one back:
--   update public.videos set removed_at = null where id = '...';
--
-- WARNING: the extension uses the publishable key, which is in the repo. Anyone who
-- has it can read this list and hide or unhide videos, but not add or change them.

create table if not exists public.videos (
  id text primary key check (id ~ '^[A-Za-z0-9_-]{11}$'),
  category text not null check (category in ('english', 'lecture')),
  show text not null, -- the programme or the speaker
  title text not null,
  length text, -- e.g. '30 min'
  published_at date,
  removed_at timestamptz, -- null = still offered
  created_at timestamptz not null default now()
);

alter table public.videos enable row level security;

revoke all on public.videos from anon, authenticated;
grant select on public.videos to anon;
grant update (removed_at) on public.videos to anon;

drop policy if exists "anon read videos" on public.videos;
create policy "anon read videos"
  on public.videos for select
  to anon using (true);

drop policy if exists "anon remove videos" on public.videos;
create policy "anon remove videos"
  on public.videos for update
  to anon using (true) with check (true);

-- Foreign Correspondent, ABC Australia, from youtube.com/@ABCNewsIndepth.
insert into public.videos (id, category, show, title, length) values
  ('gb0bFbEI6Uo', 'english', 'Foreign Correspondent', 'Can Andy Burnham deliver on his radical vision for Britain?', '31 min'),
  ('CJTK9dazMSE', 'english', 'Foreign Correspondent', 'Surviving sin city: Sex and death in Thailand''s tourist paradise', '31 min'),
  ('KErmR9e9xFw', 'english', 'Foreign Correspondent', 'Who will save Lebanon?', '32 min'),
  ('T0cmWnGID2k', 'english', 'Foreign Correspondent', 'Could the South China Sea become the next global battleground?', '30 min'),
  ('uqfum3s4hag', 'english', 'Foreign Correspondent', 'Norway''s New Oil: How Norway sold the world on salmon', '30 min'),
  ('sovr-Lxslhc', 'english', 'Foreign Correspondent', 'How China is already living in an EV future', '30 min'),
  ('Y0NYde-5Ivo', 'english', 'Foreign Correspondent', 'Is it Game Over For MBS''s Trillion Dollar Dream in Saudi Arabia?', '31 min'),
  ('Abi8Gpl0g4E', 'english', 'Foreign Correspondent', 'The battle to make New York liveable again', '30 min'),
  ('bWTbV-Mt9qA', 'english', 'Foreign Correspondent', 'Braving Ireland''s monstrous big waves', '30 min'),
  ('nxnq3JYUSlQ', 'english', 'Foreign Correspondent', 'Ruptured NATO, Looming Russia and Denmark''s Military Surge', '30 min'),
  ('ewnorRepsno', 'english', 'Foreign Correspondent', 'Crumbling Giants: The Ancient Alpine towns of Switzerland under Threat', '30 min'),
  ('NXuOYx6IsPA', 'english', 'Foreign Correspondent', 'Inside the Prabowo Era: Indonesia''s Democratic Test', '30 min'),
  ('A8U2p8CqJ00', 'english', 'Foreign Correspondent', 'Trump''s America through Australian Eyes', '30 min'),
  ('WyAHknq_5hQ', 'english', 'Foreign Correspondent', 'The uncomfortable truth behind your cup of tea', '29 min'),
  ('3DyYzr-OcKI', 'english', 'Foreign Correspondent', 'Is Mass Tourism Ruining Barcelona and Ibiza?', '29 min'),
  ('M2IQuXbExjU', 'english', 'Foreign Correspondent', 'Inside Mexico''s Most Powerful Drug Cartel', '31 min'),
  ('cBYryDFLO4Y', 'english', 'Foreign Correspondent', 'Is Thailand the New Weed Capital of the World?', '30 min'),
  ('autMHvj3exA', 'english', 'Foreign Correspondent', 'This Concrete Dome Holds A Leaking Toxic Timebomb', '42 min'),
  ('qLidxfL8q1Q', 'english', 'Foreign Correspondent', 'Saudis have been Abandoning their Kids Abroad, Now the Children want Answers', '30 min'),
  ('DU37axiV2Iw', 'english', 'Foreign Correspondent', 'Life Inside Bali''s Infamous Kerobokan Prison', '32 min'),
  ('IFpZZZLSYh4', 'english', 'Foreign Correspondent', 'Why is Japan Fortifying its Small Islands, and why is it such a big deal?', '30 min'),
  ('SORthIsoLP0', 'english', 'Foreign Correspondent', 'Living Lonely and Loveless in Japan', '30 min'),
  ('DjuU57sCLoo', 'english', 'Foreign Correspondent', 'Cartels, Tariffs and Fentanyl, the US-Mexico Border Showdown Investigated', '30 min'),
  ('bB3kuuBPVys', 'english', 'Foreign Correspondent', 'The environmental disaster fuelled by used clothes and fast fashion', '30 min'),
  ('3QjufrxigE4', 'english', 'Foreign Correspondent', 'Going Undercover In Venezuela', '28 min')
on conflict (id) do nothing;
