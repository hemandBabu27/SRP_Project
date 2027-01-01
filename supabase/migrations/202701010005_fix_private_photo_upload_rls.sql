-- TRACE hotfix: allow authenticated reporters to upload into their own private folder.
-- Run this migration in the Supabase SQL Editor.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('case-evidence', 'case-evidence', false, 10485760, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

-- The report forms upload to: <auth.uid()>/<missing|found>/<random-file>.
drop policy if exists "Owners can upload private case evidence" on storage.objects;
drop policy if exists "TRACE reporters upload own case evidence" on storage.objects;

create policy "TRACE reporters upload own case evidence"
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'case-evidence'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

grant insert on table storage.objects to authenticated;

-- The report forms also write this column after the image upload.
alter table public.posts
add column if not exists private_evidence_path text;
