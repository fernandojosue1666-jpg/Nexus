-- NEXUS Science Hub: security foundation for Supabase PostgreSQL.
-- Apply in Supabase SQL Editor. Review this migration before production.
-- IMPORTANT: never put the service_role / secret key in browser code.

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 40),
  avatar_path text check (avatar_path is null or avatar_path ~ ('^' || id::text || '/[^/]{1,180}$')),
  cover_path text check (cover_path is null or cover_path ~ ('^' || id::text || '/[^/]{1,180}$')),
  -- role is not writable by normal authenticated users; assign privileged roles server-side only.
  role text not null default 'user' check (role in ('user', 'founder', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.user_progress (
  user_id uuid primary key references auth.users(id) on delete cascade,
  tokens bigint not null default 20 check (tokens >= 0),
  earned_tokens bigint not null default 20 check (earned_tokens >= 0),
  rank smallint not null default 0 check (rank between 0 and 10),
  updated_at timestamptz not null default now()
);

create table if not exists public.community_quizzes (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 8 and 100),
  category text not null check (category in ('Astronomía','Física','Biología','Neurociencia','Ciencia Cotidiana')),
  content text not null check (char_length(content) between 80 and 5000),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.quiz_stages (
  id uuid primary key default gen_random_uuid(),
  quiz_id uuid not null references public.community_quizzes(id) on delete cascade,
  stage_number smallint not null check (stage_number between 1 and 3),
  stage_data jsonb not null check (pg_column_size(stage_data) <= 32768),
  unique (quiz_id, stage_number)
);

create table if not exists public.token_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  amount bigint not null check (amount <> 0),
  reason text not null check (char_length(reason) between 1 and 120),
  reference_id text,
  created_at timestamptz not null default now()
);

-- Create a basic profile/progress row for each new Auth identity.
create or replace function public.handle_new_nexus_user()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(nullif(left(trim(new.raw_user_meta_data ->> 'display_name'), 40), ''), 'Investigador'))
  on conflict (id) do nothing;

  insert into public.user_progress (user_id, tokens, earned_tokens, rank)
  values (new.id, 20, 20, 0)
  on conflict (user_id) do nothing;
  return new;
end;
$$;
revoke all on function public.handle_new_nexus_user() from public, anon, authenticated;
drop trigger if exists on_nexus_auth_user_created on auth.users;
create trigger on_nexus_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_nexus_user();

-- RLS everywhere. Revoke broad client privileges first.
alter table public.profiles enable row level security;
alter table public.user_progress enable row level security;
alter table public.community_quizzes enable row level security;
alter table public.quiz_stages enable row level security;
alter table public.token_transactions enable row level security;

revoke all on public.profiles from anon, authenticated;
revoke all on public.user_progress from anon, authenticated;
revoke all on public.community_quizzes from anon, authenticated;
revoke all on public.quiz_stages from anon, authenticated;
revoke all on public.token_transactions from anon, authenticated;

-- Public profile fields only; email and password are not stored in this table.
grant select (id, display_name, avatar_path, cover_path, created_at) on public.profiles to anon, authenticated;
grant insert (id, display_name) on public.profiles to authenticated;
grant update (display_name, avatar_path, cover_path) on public.profiles to authenticated;

create policy "profiles are publicly readable"
on public.profiles for select to anon, authenticated using (true);
create policy "users create their own profile"
on public.profiles for insert to authenticated with check (auth.uid() = id);
create policy "users update only their own public fields"
on public.profiles for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);

-- Users can read their own progression. Writes must go through a trusted server/Edge Function.
grant select on public.user_progress to authenticated;
create policy "users read own progression"
on public.user_progress for select to authenticated using (auth.uid() = user_id);

-- Active quizzes are public; creators can read/manage their own drafts.
grant select on public.community_quizzes to anon, authenticated;
grant insert (creator_id, title, category, content, is_active) on public.community_quizzes to authenticated;
grant update (title, category, content, is_active) on public.community_quizzes to authenticated;
create policy "active quizzes are public or creator-owned"
on public.community_quizzes for select to anon, authenticated
using (is_active = true or auth.uid() = creator_id);
create policy "only max-rank users create quizzes as themselves"
on public.community_quizzes for insert to authenticated
with check (auth.uid() = creator_id and exists (
  select 1 from public.user_progress up where up.user_id = auth.uid() and up.rank = 10
));
create policy "creators update their own quizzes"
on public.community_quizzes for update to authenticated
using (auth.uid() = creator_id) with check (auth.uid() = creator_id);
create policy "creators delete their own quizzes"
on public.community_quizzes for delete to authenticated
using (auth.uid() = creator_id);
grant delete on public.community_quizzes to authenticated;

-- Stage payloads are readable only when their parent quiz is visible; writes belong to quiz owner.
grant select on public.quiz_stages to anon, authenticated;
grant insert (quiz_id, stage_number, stage_data) on public.quiz_stages to authenticated;
grant update (stage_data) on public.quiz_stages to authenticated;
create policy "quiz stages visible with parent quiz"
on public.quiz_stages for select to anon, authenticated
using (exists (
  select 1 from public.community_quizzes q
  where q.id = quiz_id and (q.is_active = true or q.creator_id = auth.uid())
));
create policy "quiz owners add stages"
on public.quiz_stages for insert to authenticated
with check (exists (select 1 from public.community_quizzes q where q.id = quiz_id and q.creator_id = auth.uid()));
create policy "quiz owners update stages"
on public.quiz_stages for update to authenticated
using (exists (select 1 from public.community_quizzes q where q.id = quiz_id and q.creator_id = auth.uid()))
with check (exists (select 1 from public.community_quizzes q where q.id = quiz_id and q.creator_id = auth.uid()));
create policy "quiz owners delete stages"
on public.quiz_stages for delete to authenticated
using (exists (select 1 from public.community_quizzes q where q.id = quiz_id and q.creator_id = auth.uid()));
grant delete on public.quiz_stages to authenticated;

-- Transaction records are read-only for clients; only trusted server functions write them.
grant select on public.token_transactions to authenticated;
create policy "users read own token history"
on public.token_transactions for select to authenticated using (auth.uid() = user_id);

-- Private storage bucket. Files live under <auth.uid()>/<filename>.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('nexus-profiles', 'nexus-profiles', false, 6291456, array['image/jpeg','image/png','image/webp','image/gif'])
on conflict (id) do update set public = false, file_size_limit = 6291456,
  allowed_mime_types = array['image/jpeg','image/png','image/webp','image/gif'];

create policy "users read own profile files"
on storage.objects for select to authenticated
using (bucket_id = 'nexus-profiles' and (storage.foldername(name))[1] = auth.uid()::text
  and coalesce(array_length(storage.foldername(name), 1), 0) = 1);
create policy "users upload own profile files"
on storage.objects for insert to authenticated
with check (bucket_id = 'nexus-profiles' and (storage.foldername(name))[1] = auth.uid()::text
  and coalesce(array_length(storage.foldername(name), 1), 0) = 1);
create policy "users update own profile files"
on storage.objects for update to authenticated
using (bucket_id = 'nexus-profiles' and (storage.foldername(name))[1] = auth.uid()::text
  and coalesce(array_length(storage.foldername(name), 1), 0) = 1)
with check (bucket_id = 'nexus-profiles' and (storage.foldername(name))[1] = auth.uid()::text
  and coalesce(array_length(storage.foldername(name), 1), 0) = 1);
create policy "users delete own profile files"
on storage.objects for delete to authenticated
using (bucket_id = 'nexus-profiles' and (storage.foldername(name))[1] = auth.uid()::text
  and coalesce(array_length(storage.foldername(name), 1), 0) = 1);

-- Do not add policies that let users edit their own role, token balance, rank, or token history.
-- Server-side service role may administer these tables; never expose it to clients.
grant all on public.profiles, public.user_progress, public.token_transactions to service_role;
grant all on public.community_quizzes, public.quiz_stages to service_role;

-- Assign founder/admin privileges and grant rewards only from trusted Edge Functions using
-- server-side credentials stored as secrets. Never expose those credentials in the website.
