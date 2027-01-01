-- Public TRACE community board: expose only coarse district/state fields.
-- Safe to apply more than once.

alter table public.posts
  add column if not exists district text,
  add column if not exists state text;

-- Backfill coarse location fields from the existing free-text location.
-- Never grant public access to last_seen_location, coordinates, images or contact data.
with parsed as (
  select
    id,
    regexp_split_to_array(trim(coalesce(last_seen_location, '')), '\s*,\s*') as parts
  from public.posts
  where coalesce(trim(district), '') = ''
     or coalesce(trim(state), '') = ''
),
classified as (
  select
    id,
    parts,
    lower(parts[array_length(parts, 1)]) in (
      'andhra pradesh','arunachal pradesh','assam','bihar','chhattisgarh',
      'goa','gujarat','haryana','himachal pradesh','jharkhand','karnataka',
      'kerala','madhya pradesh','maharashtra','manipur','meghalaya','mizoram',
      'nagaland','odisha','punjab','rajasthan','sikkim','tamil nadu','telangana',
      'tripura','uttar pradesh','uttarakhand','west bengal',
      'andaman and nicobar islands','chandigarh','dadra and nagar haveli and daman and diu',
      'delhi','jammu and kashmir','ladakh','lakshadweep','puducherry'
    ) as last_part_is_state
  from parsed
  where cardinality(parts) > 0
)
update public.posts p
set
  district = coalesce(
    nullif(trim(p.district), ''),
    case
      when cardinality(c.parts) >= 2 and c.last_part_is_state then nullif(trim(c.parts[cardinality(c.parts) - 1]), '')
      when cardinality(c.parts) >= 1 and not c.last_part_is_state
        and length(c.parts[cardinality(c.parts)]) <= 30
        and c.parts[cardinality(c.parts)] !~ '[0-9]'
        then nullif(trim(c.parts[cardinality(c.parts)]), '')
      when cardinality(c.parts) = 1
        and length(c.parts[1]) <= 30 and c.parts[1] !~ '[0-9]'
        then nullif(trim(c.parts[1]), '')
      else null
    end
  ),
  state = coalesce(
    nullif(trim(p.state), ''),
    case when c.last_part_is_state then nullif(trim(c.parts[cardinality(c.parts)]), '') else null end
  )
from classified c
where p.id = c.id;

-- These are the only extra public fields required by the community summary.
grant select (district, state) on public.posts to anon, authenticated;
grant insert (district, state) on public.posts to authenticated;
