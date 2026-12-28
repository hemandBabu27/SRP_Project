-- Persist the map pin selected on both missing-person and found-person reports.
alter table public.posts
  add column if not exists location_latitude double precision,
  add column if not exists location_longitude double precision;

alter table public.posts
  drop constraint if exists posts_location_latitude_range,
  drop constraint if exists posts_location_longitude_range;

alter table public.posts
  add constraint posts_location_latitude_range
    check (location_latitude is null or location_latitude between -90 and 90),
  add constraint posts_location_longitude_range
    check (location_longitude is null or location_longitude between -180 and 180);

grant select (location_latitude, location_longitude)
  on public.posts to anon, authenticated;
grant insert (location_latitude, location_longitude)
  on public.posts to authenticated;
