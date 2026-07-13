-- Create profiles table
create table public.profiles (
  id uuid not null references auth.users on delete cascade,
  full_name text,
  phone_number text,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  
  primary key (id)
);

-- Create posts table
create table public.posts (
  id uuid not null default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  post_type text not null check (post_type in ('MISSING', 'FOUND')),
  full_name text not null,
  age integer,
  height text,
  weight text,
  last_seen_date timestamp with time zone not null,
  last_seen_location text not null,
  description text not null,
  image_url text,
  status text not null default 'ACTIVE' check (status in ('ACTIVE', 'RESOLVED')),
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  
  primary key (id)
);

-- Enable Row Level Security (RLS)
alter table public.profiles enable row level security;
alter table public.posts enable row level security;

-- Profiles Policies
-- 1. Anyone can view profiles
create policy "Public profiles are viewable by everyone."
  on profiles for select
  using ( true );

-- 2. Users can insert their own profile.
create policy "Users can insert their own profile."
  on profiles for insert
  with check ( auth.uid() = id );

-- 3. Users can update their own profile.
create policy "Users can update own profile."
  on profiles for update
  using ( auth.uid() = id );

-- Posts Policies
-- 1. Anyone can view posts
create policy "Posts are viewable by everyone."
  on posts for select
  using ( true );

-- 2. Authenticated users can create posts
create policy "Authenticated users can create posts"
  on posts for insert
  to authenticated
  with check ( auth.uid() = user_id );

-- 3. Users can update their own posts (e.g. marking as resolved)
create policy "Users can update their own posts"
  on posts for update
  to authenticated
  using ( auth.uid() = user_id );
  
-- 4. Users can delete their own posts
create policy "Users can delete their own posts"
  on posts for delete
  to authenticated
  using ( auth.uid() = user_id );

-- Function to handle new user signup automatically creating a profile
create function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, new.raw_user_meta_data->>'full_name');
  return new;
end;
$$;

-- Trigger for new user signup
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- Set up Storage for images
insert into storage.buckets (id, name, public) 
values ('images', 'images', true);

-- Storage RLS Policies
-- 1. Anyone can read images
create policy "Public Access"
  on storage.objects for select
  using ( bucket_id = 'images' );

-- 2. Authenticated users can upload images
create policy "Authenticated users can upload images"
  on storage.objects for insert
  to authenticated
  with check ( bucket_id = 'images' );
