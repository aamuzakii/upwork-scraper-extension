-- A public Storage bucket for your own MP4s, played inside the overlay's Watch deck.
--
-- Upload in the Supabase dashboard: Storage → overlay-videos → Upload. The Watch deck
-- lists the bucket by itself, so no code change is needed per video. The file name,
-- without ".mp4", becomes the title.
--
-- Public: anyone with a file's link can watch it, and anyone with the publishable key
-- can list the file names. Only you, in the dashboard, can upload or delete.
-- Free plan: at most 50 MB per file and 5 GB of downloads a month.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('overlay-videos', 'overlay-videos', true, 52428800, array['video/mp4', 'video/webm'])
on conflict (id) do nothing;

-- Listing the bucket needs a select policy; reading a file by its public link does not.
drop policy if exists "anon list overlay videos" on storage.objects;
create policy "anon list overlay videos"
  on storage.objects for select
  to anon using (bucket_id = 'overlay-videos');
