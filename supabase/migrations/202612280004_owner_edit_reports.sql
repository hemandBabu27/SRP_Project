-- Allow authenticated report owners to edit the public report fields.
-- The existing RLS policy "Owners can update own posts" still restricts
-- updates to rows whose user_id matches auth.uid().
grant update (
  full_name,
  age,
  height,
  weight,
  last_seen_date,
  last_seen_location,
  description,
  location_latitude,
  location_longitude
) on public.posts to authenticated;
