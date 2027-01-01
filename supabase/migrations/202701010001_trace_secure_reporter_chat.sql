-- TRACE secure reporter chat. Messages are encrypted by the Edge Function before database storage.
create table if not exists public.trace_chats (
  id uuid primary key default gen_random_uuid(),
  missing_post_id uuid not null references public.posts(id) on delete cascade,
  found_post_id uuid not null references public.posts(id) on delete cascade,
  missing_reporter_id uuid not null references auth.users(id) on delete cascade,
  found_reporter_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (missing_post_id, found_post_id),
  check (missing_reporter_id <> found_reporter_id)
);

create table if not exists public.trace_chat_messages (
  id uuid primary key default gen_random_uuid(),
  chat_id uuid not null references public.trace_chats(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  ciphertext text not null,
  iv text not null,
  created_at timestamptz not null default now()
);

create index if not exists trace_chat_messages_chat_created_idx
  on public.trace_chat_messages(chat_id, created_at);

alter table public.trace_chats enable row level security;
alter table public.trace_chat_messages enable row level security;

-- All chat reads/writes go through the authenticated Edge Function.
revoke all on public.trace_chats from anon, authenticated;
revoke all on public.trace_chat_messages from anon, authenticated;
grant all on public.trace_chats to service_role;
grant all on public.trace_chat_messages to service_role;

comment on table public.trace_chats is 'Private chat links between reporters of a possible missing/found pair.';
comment on table public.trace_chat_messages is 'AES-256-GCM ciphertext only; plaintext is never stored.';
