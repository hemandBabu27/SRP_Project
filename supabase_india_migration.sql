-- SAHAYA India-ready expansion. Run once in Supabase SQL Editor.
-- Existing columns and records are preserved.

alter table public.profiles
  add column if not exists preferred_language text not null default 'en'
    check (preferred_language in ('en','ml','hi')),
  add column if not exists district text,
  add column if not exists state text default 'Kerala',
  add column if not exists consent_to_contact boolean not null default false;

alter table public.posts
  add column if not exists state text default 'Kerala',
  add column if not exists district text,
  add column if not exists pincode varchar(6),
  add column if not exists police_station text,
  add column if not exists landmark text,
  add column if not exists latitude double precision,
  add column if not exists longitude double precision,
  add column if not exists preferred_language text not null default 'en'
    check (preferred_language in ('en','ml','hi')),
  add column if not exists alternate_names text[] not null default '{}',
  add column if not exists clothing_description text,
  add column if not exists identifying_marks text,
  add column if not exists contact_method text,
  add column if not exists contact_value text,
  add column if not exists police_complaint_number text,
  add column if not exists metadata jsonb not null default '{}'::jsonb,
  add column if not exists metadata_extracted_at timestamptz,
  add column if not exists face_processing_consent boolean not null default false,
  add column if not exists face_processing_provider text,
  add column if not exists face_processing_status text not null default 'NOT_REQUESTED'
    check (face_processing_status in ('NOT_REQUESTED','PENDING','REVIEW_REQUIRED','REJECTED','DELETED')),
  add column if not exists verified_by_authority boolean not null default false,
  add column if not exists verified_at timestamptz;

create index if not exists posts_india_location_idx
  on public.posts (state, district, pincode);
create index if not exists posts_active_type_date_idx
  on public.posts (status, post_type, last_seen_date desc);
create index if not exists posts_metadata_gin_idx
  on public.posts using gin (metadata);

-- User-submitted sightings/leads. Do not expose reporter contact details publicly.
create table if not exists public.sightings (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  reporter_id uuid references auth.users(id) on delete set null,
  sighting_at timestamptz not null,
  location_text text not null,
  district text,
  state text default 'Kerala',
  pincode varchar(6),
  landmark text,
  details text not null,
  contact_name text,
  contact_phone text,
  status text not null default 'NEW'
    check (status in ('NEW','UNDER_REVIEW','SHARED_WITH_AUTHORITY','CLOSED')),
  created_at timestamptz not null default now()
);
alter table public.sightings enable row level security;
drop policy if exists "Reporter can submit sightings" on public.sightings;
create policy "Reporter can submit sightings" on public.sightings
  for insert to authenticated with check (auth.uid() = reporter_id);
drop policy if exists "Reporter can view own sightings" on public.sightings;
create policy "Reporter can view own sightings" on public.sightings
  for select to authenticated using (auth.uid() = reporter_id);

-- Private audit trail for moderator actions.
create table if not exists public.case_audit (
  id bigint generated always as identity primary key,
  post_id uuid references public.posts(id) on delete set null,
  actor_id uuid references auth.users(id) on delete set null,
  action text not null,
  note text,
  created_at timestamptz not null default now()
);
alter table public.case_audit enable row level security;
-- No public policies: access only through trusted server-side service-role functions.

-- Storage: create a PRIVATE bucket named case-evidence in Dashboard > Storage.
-- Keep identity documents and original photos private. Never expose service-role keys.
