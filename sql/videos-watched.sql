-- Lets the overlay's "Finished" button mark a video as watched completely.
--
-- Run this once in the Supabase SQL editor, after sql/videos.sql and before loading
-- the extension version that has the button.
--
-- A finished video is never offered again, on any device. To bring one back:
--   update public.videos set watched_at = null where id = '...';
--
-- WARNING: as with removed_at, anyone with the publishable key can set or clear it.

alter table public.videos
  -- null = not finished, so still offered.
  add column if not exists watched_at timestamptz;

grant update (watched_at) on public.videos to anon;
