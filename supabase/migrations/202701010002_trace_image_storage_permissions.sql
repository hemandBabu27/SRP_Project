-- Ensure TRACE case image buckets and upload permissions exist.
-- Safe to run repeatedly in the Supabase SQL Editor.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('images', 'images', true, 10485760, array['image/jpeg', 'image/png', 'image/webp']),
  ('case-evidence', 'case-evidence', false, 10485760, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public can view case images" on storage.objects;
create policy "Public can view case images"
  on storage.objects for select
  using (bucket_id = 'images');

drop policy if exists "Signed-in users can upload case images" on storage.objects;
create policy "Signed-in users can upload case images"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'images');

drop policy if exists "Owners can upload private case evidence" on storage.objects;
create policy "Owners can upload private case evidence"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'case-evidence'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Owners can view their private case evidence" on storage.objects;
create policy "Owners can view their private case evidence"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'case-evidence'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Owners can delete their private case evidence" on storage.objects;
create policy "Owners can delete their private case evidence"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'case-evidence'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
