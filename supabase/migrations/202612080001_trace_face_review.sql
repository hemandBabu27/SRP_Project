-- Base schema must exist before the consent/face-review additions below.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  phone_number text,
  created_at timestamptz not null default now()
);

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
  created_at timestamptz not null default now()
);

-- TRACE private evidence and consent-gated face-review workflow.
-- Review and apply to the existing project before enabling the API.
alter table public.posts
  add column if not exists face_processing_consent boolean not null default false,
  add column if not exists private_evidence_path text;

create table if not exists public.face_match_reviews (
  id uuid primary key default gen_random_uuid(),
  missing_post_id uuid not null references public.posts(id) on delete cascade,
  found_post_id uuid not null references public.posts(id) on delete cascade,
  requested_by uuid not null references auth.users(id) on delete restrict,
  cosine_similarity real not null check (cosine_similarity >= -1 and cosine_similarity <= 1),
  review_threshold real not null,
  result text not null check (result in ('REVIEW_CANDIDATE','NO_REVIEW_FLAG')),
  human_review_status text not null default 'PENDING'
    check (human_review_status in ('PENDING','CONFIRMED_BY_AUTHORITY','DISMISSED','NEEDS_MORE_INFO')),
  created_at timestamptz not null default now(),
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  reviewer_note text
);

alter table public.face_match_reviews enable row level security;
-- No client policies: only the trusted Edge Function/service role can read or write results.
create index if not exists face_match_reviews_missing_idx
  on public.face_match_reviews (missing_post_id, created_at desc);
create index if not exists face_match_reviews_found_idx
  on public.face_match_reviews (found_post_id, created_at desc);

-- Keep private evidence paths private: do not add this field to public views or client-facing selects.
