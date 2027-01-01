-- TRACE: private report photos, mutual photo/detail sharing, and database-triggered match alerts.
-- Apply this migration in the Supabase SQL Editor before deploying the app changes.

create extension if not exists pg_trgm;

-- Match records are generated immediately whenever a report is inserted or materially updated.
create table if not exists public.trace_possible_matches (
  id uuid primary key default gen_random_uuid(),
  missing_post_id uuid not null references public.posts(id) on delete cascade,
  found_post_id uuid not null references public.posts(id) on delete cascade,
  missing_reporter_id uuid not null references auth.users(id) on delete cascade,
  found_reporter_id uuid not null references auth.users(id) on delete cascade,
  match_percentage integer not null check (match_percentage between 0 and 100),
  missing_share_approved boolean not null default false,
  found_share_approved boolean not null default false,
  rejected boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (missing_post_id, found_post_id),
  check (missing_reporter_id <> found_reporter_id)
);

alter table public.trace_possible_matches enable row level security;
revoke all on public.trace_possible_matches from anon, authenticated;
grant select on public.trace_possible_matches to authenticated;
grant all on public.trace_possible_matches to service_role;

drop policy if exists "Reporters can view their possible matches" on public.trace_possible_matches;
create policy "Reporters can view their possible matches"
  on public.trace_possible_matches for select to authenticated
  using (auth.uid() = missing_reporter_id or auth.uid() = found_reporter_id);

-- Called by the client after an explicit choice. Approval is per reporter and per pair.
create or replace function public.respond_to_trace_match(p_match_id uuid, p_approve boolean)
returns public.trace_possible_matches
language plpgsql
security definer
set search_path = public
as $$
declare
  result_row public.trace_possible_matches;
begin
  update public.trace_possible_matches
  set missing_share_approved = case
        when missing_reporter_id = auth.uid() then p_approve
        else missing_share_approved end,
      found_share_approved = case
        when found_reporter_id = auth.uid() then p_approve
        else found_share_approved end,
      rejected = case when p_approve then rejected else true end,
      updated_at = now()
  where id = p_match_id
    and (missing_reporter_id = auth.uid() or found_reporter_id = auth.uid())
  returning * into result_row;

  if not found then
    raise exception 'Possible match not found or access denied';
  end if;

  return result_row;
end;
$$;

revoke all on function public.respond_to_trace_match(uuid, boolean) from public, anon;
grant execute on function public.respond_to_trace_match(uuid, boolean) to authenticated;

-- The private bucket permits the uploader and, only after both approvals, the other reporter.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('case-evidence', 'case-evidence', false, 10485760, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Stop serving all case photos through the public images bucket.
update storage.buckets set public = false where id = 'images';
drop policy if exists "Public can view case images" on storage.objects;
drop policy if exists "Signed-in users can upload case images" on storage.objects;

drop policy if exists "Owners can upload private case evidence" on storage.objects;
create policy "Owners can upload private case evidence"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'case-evidence' and (storage.foldername(name))[1] = auth.uid()::text);

create or replace function public.can_view_trace_photo(p_object_name text)
returns boolean
language sql
stable
security definer
set search_path = public
as $
  select exists (
    select 1 from public.posts p
    where p.private_evidence_path = p_object_name and p.user_id = auth.uid()
  ) or exists (
    select 1
    from public.posts p
    join public.trace_possible_matches pm
      on (pm.missing_post_id = p.id or pm.found_post_id = p.id)
    where p.private_evidence_path = p_object_name
      and pm.missing_share_approved and pm.found_share_approved
      and not pm.rejected
      and (pm.missing_reporter_id = auth.uid() or pm.found_reporter_id = auth.uid())
  );
$;
revoke all on function public.can_view_trace_photo(text) from public, anon;
grant execute on function public.can_view_trace_photo(text) to authenticated;

drop policy if exists "Owners or mutually approved reporters can view private case evidence" on storage.objects;
create policy "Owners or mutually approved reporters can view private case evidence"
  on storage.objects for select to authenticated
  using (bucket_id = 'case-evidence' and public.can_view_trace_photo(name));

drop policy if exists "Owners can delete their private case evidence" on storage.objects;
create policy "Owners can delete their private case evidence"
  on storage.objects for delete to authenticated
  using (bucket_id = 'case-evidence' and (storage.foldername(name))[1] = auth.uid()::text);

-- Calculate a weighted report-detail compatibility score in the database.
-- This is a lead for human review, never an identity decision.
create or replace function public.trace_create_possible_matches()
returns trigger
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  candidate public.posts;
  n numeric;
  a numeric;
  h numeric;
  w numeric;
  loc numeric;
  d numeric;
  total_weight numeric;
  weighted_total numeric;
  signal_count integer;
  score integer;
begin
  if new.status <> 'ACTIVE' then
    delete from public.trace_possible_matches
    where missing_post_id = new.id or found_post_id = new.id;
    return new;
  end if;

  for candidate in
    select *
    from public.posts p
    where p.status = 'ACTIVE'
      and p.user_id <> new.user_id
      and p.post_type <> new.post_type
  loop
    if new.post_type = 'MISSING' then
      -- n is intentionally unavailable for generic/unknown names.
      n := case
        when lower(trim(coalesce(new.full_name,''))) in ('','unknown','not known','unidentified','name unknown','not available','n/a','na','anonymous')
          or lower(trim(coalesce(candidate.full_name,''))) in ('','unknown','not known','unidentified','name unknown','not available','n/a','na','anonymous')
          then null
        else similarity(lower(new.full_name), lower(candidate.full_name)) * 100 end;
      a := case when new.age is null or candidate.age is null then null
        when abs(new.age-candidate.age) <= 2 then 100
        when abs(new.age-candidate.age) <= 5 then 85
        when abs(new.age-candidate.age) <= 8 then 65
        when abs(new.age-candidate.age) <= 12 then 40
        when abs(new.age-candidate.age) <= 16 then 15 else 0 end;
      h := case when coalesce(new.height,'') !~ '^[0-9]+(\.[0-9]+)?$' or coalesce(candidate.height,'') !~ '^[0-9]+(\.[0-9]+)?$' then null
        when abs(new.height::numeric-candidate.height::numeric) <= 2 then 100
        when abs(new.height::numeric-candidate.height::numeric) <= 5 then 85
        when abs(new.height::numeric-candidate.height::numeric) <= 10 then 60
        when abs(new.height::numeric-candidate.height::numeric) <= 15 then 30 else 0 end;
      w := case when coalesce(new.weight,'') !~ '^[0-9]+(\.[0-9]+)?$' or coalesce(candidate.weight,'') !~ '^[0-9]+(\.[0-9]+)?$' then null
        when abs(new.weight::numeric-candidate.weight::numeric) <= 3 then 100
        when abs(new.weight::numeric-candidate.weight::numeric) <= 7 then 85
        when abs(new.weight::numeric-candidate.weight::numeric) <= 15 then 60
        when abs(new.weight::numeric-candidate.weight::numeric) <= 25 then 30 else 0 end;
      loc := case when coalesce(new.last_seen_location,'') = '' or coalesce(candidate.last_seen_location,'') = '' then null
        else similarity(lower(new.last_seen_location), lower(candidate.last_seen_location)) * 100 end;
      d := case when new.last_seen_date is null or candidate.last_seen_date is null then null
        when abs(extract(epoch from (new.last_seen_date-candidate.last_seen_date))/86400) <= 7 then 100
        when abs(extract(epoch from (new.last_seen_date-candidate.last_seen_date))/86400) <= 30 then 85
        when abs(extract(epoch from (new.last_seen_date-candidate.last_seen_date))/86400) <= 90 then 65
        when abs(extract(epoch from (new.last_seen_date-candidate.last_seen_date))/86400) <= 180 then 40
        when abs(extract(epoch from (new.last_seen_date-candidate.last_seen_date))/86400) <= 365 then 20 else 0 end;
    else
      n := case
        when lower(trim(coalesce(new.full_name,''))) in ('','unknown','not known','unidentified','name unknown','not available','n/a','na','anonymous')
          or lower(trim(coalesce(candidate.full_name,''))) in ('','unknown','not known','unidentified','name unknown','not available','n/a','na','anonymous')
          then null
        else similarity(lower(new.full_name), lower(candidate.full_name)) * 100 end;
      a := case when new.age is null or candidate.age is null then null
        when abs(new.age-candidate.age) <= 2 then 100
        when abs(new.age-candidate.age) <= 5 then 85
        when abs(new.age-candidate.age) <= 8 then 65
        when abs(new.age-candidate.age) <= 12 then 40
        when abs(new.age-candidate.age) <= 16 then 15 else 0 end;
      h := case when coalesce(new.height,'') !~ '^[0-9]+(\.[0-9]+)?$' or coalesce(candidate.height,'') !~ '^[0-9]+(\.[0-9]+)?$' then null
        when abs(new.height::numeric-candidate.height::numeric) <= 2 then 100
        when abs(new.height::numeric-candidate.height::numeric) <= 5 then 85
        when abs(new.height::numeric-candidate.height::numeric) <= 10 then 60
        when abs(new.height::numeric-candidate.height::numeric) <= 15 then 30 else 0 end;
      w := case when coalesce(new.weight,'') !~ '^[0-9]+(\.[0-9]+)?$' or coalesce(candidate.weight,'') !~ '^[0-9]+(\.[0-9]+)?$' then null
        when abs(new.weight::numeric-candidate.weight::numeric) <= 3 then 100
        when abs(new.weight::numeric-candidate.weight::numeric) <= 7 then 85
        when abs(new.weight::numeric-candidate.weight::numeric) <= 15 then 60
        when abs(new.weight::numeric-candidate.weight::numeric) <= 25 then 30 else 0 end;
      loc := case when coalesce(new.last_seen_location,'') = '' or coalesce(candidate.last_seen_location,'') = '' then null
        else similarity(lower(new.last_seen_location), lower(candidate.last_seen_location)) * 100 end;
      d := case when new.last_seen_date is null or candidate.last_seen_date is null then null
        when abs(extract(epoch from (new.last_seen_date-candidate.last_seen_date))/86400) <= 7 then 100
        when abs(extract(epoch from (new.last_seen_date-candidate.last_seen_date))/86400) <= 30 then 85
        when abs(extract(epoch from (new.last_seen_date-candidate.last_seen_date))/86400) <= 90 then 65
        when abs(extract(epoch from (new.last_seen_date-candidate.last_seen_date))/86400) <= 180 then 40
        when abs(extract(epoch from (new.last_seen_date-candidate.last_seen_date))/86400) <= 365 then 20 else 0 end;
    end if;

    total_weight := (case when n is null then 0 else 30 end)
      + (case when a is null then 0 else 20 end)
      + (case when h is null then 0 else 15 end)
      + (case when w is null then 0 else 15 end)
      + (case when loc is null then 0 else 15 end)
      + (case when d is null then 0 else 5 end);
    weighted_total := coalesce(n*30,0)+coalesce(a*20,0)+coalesce(h*15,0)+coalesce(w*15,0)+coalesce(loc*15,0)+coalesce(d*5,0);
    signal_count := (case when n >= 55 then 1 else 0 end)
      + (case when a >= 55 then 1 else 0 end)
      + (case when h >= 55 then 1 else 0 end)
      + (case when w >= 55 then 1 else 0 end)
      + (case when loc >= 55 then 1 else 0 end);
    score := case when total_weight > 0 then round(weighted_total/total_weight)::integer else 0 end;

    if total_weight >= 65 and signal_count >= 3 and score >= 68 then
      if new.post_type = 'MISSING' then
        insert into public.trace_possible_matches (
          missing_post_id, found_post_id, missing_reporter_id, found_reporter_id, match_percentage
        ) values (new.id, candidate.id, new.user_id, candidate.user_id, score)
        on conflict (missing_post_id, found_post_id) do update
          set match_percentage = excluded.match_percentage,
              missing_share_approved = false,
              found_share_approved = false,
              rejected = false,
              updated_at = now();
      else
        insert into public.trace_possible_matches (
          missing_post_id, found_post_id, missing_reporter_id, found_reporter_id, match_percentage
        ) values (candidate.id, new.id, candidate.user_id, new.user_id, score)
        on conflict (missing_post_id, found_post_id) do update
          set match_percentage = excluded.match_percentage,
              missing_share_approved = false,
              found_share_approved = false,
              rejected = false,
              updated_at = now();
      end if;
    end if;
  end loop;

  return new;
end;
$$;

drop trigger if exists trace_match_after_post_insert on public.posts;
create trigger trace_match_after_post_insert
  after insert on public.posts
  for each row execute function public.trace_create_possible_matches();

drop trigger if exists trace_match_after_post_update on public.posts;
create trigger trace_match_after_post_update
  after update of full_name, age, height, weight, last_seen_date, last_seen_location, status on public.posts
  for each row execute function public.trace_create_possible_matches();

comment on table public.trace_possible_matches is
  'Automatically generated possible missing/found matches. Private to both reporters; details/photo sharing requires approval from both.';


-- Return an uploader's own private photo path without exposing private paths in public post queries.
create or replace function public.get_my_trace_photo_path(p_post_id uuid)
returns text
language sql
security definer
set search_path = public
as $$
  select private_evidence_path
  from public.posts
  where id = p_post_id and user_id = auth.uid()
  limit 1;
$$;

revoke all on function public.get_my_trace_photo_path(uuid) from public, anon;
grant execute on function public.get_my_trace_photo_path(uuid) to authenticated;

-- Return the matched report's private data only after both reporters approve sharing.
create or replace function public.get_trace_shared_match_details(p_match_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  m public.trace_possible_matches;
  missing_data jsonb;
  found_data jsonb;
begin
  select * into m
  from public.trace_possible_matches
  where id = p_match_id
    and (missing_reporter_id = auth.uid() or found_reporter_id = auth.uid())
    and missing_share_approved
    and found_share_approved
    and not rejected;

  if not found then
    raise exception 'Both reporters must approve sharing before details are available';
  end if;

  select jsonb_build_object(
    'id', id, 'full_name', full_name, 'age', age, 'height', height, 'weight', weight,
    'last_seen_date', last_seen_date, 'last_seen_location', last_seen_location,
    'description', description, 'private_evidence_path', private_evidence_path
  ) into missing_data from public.posts where id = m.missing_post_id;

  select jsonb_build_object(
    'id', id, 'full_name', full_name, 'age', age, 'height', height, 'weight', weight,
    'last_seen_date', last_seen_date, 'last_seen_location', last_seen_location,
    'description', description, 'private_evidence_path', private_evidence_path
  ) into found_data from public.posts where id = m.found_post_id;

  return jsonb_build_object('missing', missing_data, 'found', found_data);
end;
$$;

revoke all on function public.get_trace_shared_match_details(uuid) from public, anon;
grant execute on function public.get_trace_shared_match_details(uuid) to authenticated;

-- Publish match inserts so a reporter with an open dashboard receives the alert immediately.
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'trace_possible_matches'
  ) then
    alter publication supabase_realtime add table public.trace_possible_matches;
  end if;
exception when undefined_object then
  raise notice 'supabase_realtime publication is unavailable; dashboard refresh still retrieves matches.';
end;
$$;
