-- TRACE initial Supabase setup for the missing/found reporting application.
-- Run this in the SQL Editor of project lwtfusrzdgzdmhshchln.
-- Safe to run more than once. Does not create users or expose private evidence.

create extension if not exists pgcrypto;

-- 1) User profiles (created automatically after Supabase Auth signup).
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  phone_number text,
  created_at timestamptz not null default now()
);

-- 2) Missing/found case reports.
create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  post_type text not null check (post_type in ('MISSING', 'FOUND')),
  full_name text not null,
  age integer,
  height text,
  weight text,
  last_seen_date timestamptz not null,
  last_seen_location text not null,
  description text not null,
  image_url text,
  status text not null default 'ACTIVE' check (status in ('ACTIVE', 'RESOLVED')),
  face_processing_consent boolean not null default false,
  private_evidence_path text,
  metadata jsonb not null default '{}'::jsonb,
  metadata_extracted_at timestamptz,
  created_at timestamptz not null default now()
);

-- Ensure the extra fields exist if posts was created from an older schema.
alter table public.posts
  add column if not exists face_processing_consent boolean not null default false,
  add column if not exists private_evidence_path text,
  add column if not exists metadata jsonb not null default '{}'::jsonb,
  add column if not exists metadata_extracted_at timestamptz;

create index if not exists posts_user_created_idx
  on public.posts (user_id, created_at desc);
create index if not exists posts_active_type_date_idx
  on public.posts (status, post_type, last_seen_date desc);

-- 3) Automatically create a profile for every new Auth user.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, new.raw_user_meta_data ->> 'full_name')
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- Backfill profiles for Auth users that already exist.
insert into public.profiles (id, full_name)
select id, raw_user_meta_data ->> 'full_name'
from auth.users
on conflict (id) do nothing;

-- 4) Row-level security.
alter table public.profiles enable row level security;
alter table public.posts enable row level security;

drop policy if exists "Users can view own profile" on public.profiles;
create policy "Users can view own profile"
  on public.profiles for select to authenticated
  using (auth.uid() = id);

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
  on public.profiles for update to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

drop policy if exists "Posts are publicly viewable" on public.posts;
create policy "Posts are publicly viewable"
  on public.posts for select
  using (true);

drop policy if exists "Authenticated users can create own posts" on public.posts;
create policy "Authenticated users can create own posts"
  on public.posts for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Owners can update own posts" on public.posts;
create policy "Owners can update own posts"
  on public.posts for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Owners can delete own posts" on public.posts;
create policy "Owners can delete own posts"
  on public.posts for delete to authenticated
  using (auth.uid() = user_id);

-- Restrict which columns browser clients can read. In particular, do not expose
-- private_evidence_path or face-processing consent through public post queries.
revoke all on public.profiles from anon, authenticated;
grant select (id, full_name, created_at) on public.profiles to authenticated;
grant update (full_name, phone_number) on public.profiles to authenticated;

revoke all on public.posts from anon, authenticated;
grant select (
  id, user_id, post_type, full_name, age, height, weight,
  last_seen_date, last_seen_location, description, image_url, status, created_at
) on public.posts to anon, authenticated;
grant insert (
  user_id, post_type, full_name, age, height, weight,
  last_seen_date, last_seen_location, description, image_url, status,
  face_processing_consent, private_evidence_path
) on public.posts to authenticated;
grant update (status, metadata, metadata_extracted_at) on public.posts to authenticated;
grant delete on public.posts to authenticated;
grant all on public.profiles, public.posts to service_role;

-- Metadata function needs to read/write metadata as the authenticated owner.
grant select (metadata) on public.posts to authenticated;

-- 5) Storage buckets.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'images', 'images', true, 10485760,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set public = true,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'case-evidence', 'case-evidence', false, 10485760,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set public = false,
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

-- 6) Reviewer-only biometric comparison records. No browser-client policies.
create table if not exists public.face_match_reviews (
  id uuid primary key default gen_random_uuid(),
  missing_post_id uuid not null references public.posts(id) on delete cascade,
  found_post_id uuid not null references public.posts(id) on delete cascade,
  requested_by uuid not null references auth.users(id) on delete restrict,
  cosine_similarity real not null check (cosine_similarity between -1 and 1),
  review_threshold real not null,
  result text not null check (result in ('REVIEW_CANDIDATE', 'NO_REVIEW_FLAG')),
  human_review_status text not null default 'PENDING'
    check (human_review_status in ('PENDING', 'CONFIRMED_BY_AUTHORITY', 'DISMISSED', 'NEEDS_MORE_INFO')),
  created_at timestamptz not null default now(),
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  reviewer_note text
);

alter table public.face_match_reviews enable row level security;
revoke all on public.face_match_reviews from anon, authenticated;
grant all on public.face_match_reviews to service_role;

create index if not exists face_match_reviews_missing_idx
  on public.face_match_reviews (missing_post_id, created_at desc);
create index if not exists face_match_reviews_found_idx
  on public.face_match_reviews (found_post_id, created_at desc);
