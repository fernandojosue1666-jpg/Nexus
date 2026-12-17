-- NEXUS: social data, content feedback and server-authoritative quiz rewards.
-- Apply AFTER 001_security_foundation.sql in Supabase SQL Editor.
-- Do not expose the service_role key in the website.

create table if not exists public.friend_requests (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references auth.users(id) on delete cascade,
  recipient_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','accepted','rejected','cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (sender_id <> recipient_id)
);
drop index if exists public.friend_requests_one_pending_pair;
create unique index friend_requests_one_pending_pair
  on public.friend_requests(least(sender_id, recipient_id), greatest(sender_id, recipient_id))
  where status = 'pending';

create table if not exists public.friendships (
  user_low uuid not null references auth.users(id) on delete cascade,
  user_high uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_low, user_high),
  check (user_low < user_high)
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references auth.users(id) on delete cascade,
  recipient_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 1000),
  created_at timestamptz not null default now(),
  read_at timestamptz,
  check (sender_id <> recipient_id)
);
create index if not exists messages_participants_created_idx
  on public.messages(sender_id, recipient_id, created_at desc);

create table if not exists public.global_chat (
  id bigint generated always as identity primary key,
  sender_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now()
);
create index if not exists global_chat_created_idx on public.global_chat(created_at desc);

create table if not exists public.quiz_comments (
  id uuid primary key default gen_random_uuid(),
  quiz_id uuid not null references public.community_quizzes(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now()
);
create index if not exists quiz_comments_quiz_created_idx
  on public.quiz_comments(quiz_id, created_at desc);

create table if not exists public.quiz_votes (
  quiz_id uuid not null references public.community_quizzes(id) on delete cascade,
  voter_id uuid not null references auth.users(id) on delete cascade,
  vote smallint not null check (vote in (-1, 1)),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (quiz_id, voter_id)
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (char_length(kind) between 1 and 40),
  title text not null check (char_length(title) between 1 and 120),
  body text not null check (char_length(body) between 1 and 500),
  data jsonb not null default '{}'::jsonb check (pg_column_size(data) <= 8192),
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists notifications_recipient_created_idx
  on public.notifications(recipient_id, created_at desc);

create table if not exists public.quiz_attempts (
  user_id uuid not null references auth.users(id) on delete cascade,
  quiz_id uuid not null references public.community_quizzes(id) on delete cascade,
  stage_number smallint not null check (stage_number between 1 and 3),
  completed_at timestamptz not null default now(),
  reward_tokens bigint not null default 0 check (reward_tokens >= 0),
  primary key (user_id, quiz_id, stage_number)
);
create table if not exists public.quiz_attempt_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  quiz_id uuid not null references public.community_quizzes(id) on delete cascade,
  stage_number smallint not null check (stage_number between 1 and 3),
  was_correct boolean not null,
  created_at timestamptz not null default now()
);
create index if not exists quiz_attempt_events_rate_idx
  on public.quiz_attempt_events(user_id, quiz_id, created_at desc);

-- Correct answers are stored outside the exposed public schema. Public clients can
-- download quiz prompts/options, but cannot inspect the answer key through PostgREST.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
create table if not exists private.quiz_stage_answers (
  quiz_id uuid not null,
  stage_number smallint not null check (stage_number between 1 and 3),
  correct_answer jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (quiz_id, stage_number),
  foreign key (quiz_id, stage_number)
    references public.quiz_stages(quiz_id, stage_number) on delete cascade,
  check (
    (stage_number = 1 and jsonb_typeof(correct_answer) = 'boolean') or
    (stage_number in (2, 3) and jsonb_typeof(correct_answer) = 'number'
      and correct_answer in ('0'::jsonb, '1'::jsonb, '2'::jsonb))
  )
);
alter table private.quiz_stage_answers enable row level security;
revoke all on private.quiz_stage_answers from public, anon, authenticated;
grant all on private.quiz_stage_answers to service_role;

-- Validate untrusted quiz JSON before it reaches the table. Correct answers are
-- required on inserts and can be changed only by the quiz creator through stage RLS.
create or replace function public.validate_nexus_quiz_stage()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, private, pg_temp
as $$
declare
  v_options jsonb;
  v_option jsonb;
  v_correct numeric;
  v_option_text text;
begin
  if jsonb_typeof(new.stage_data) is distinct from 'object' then
    raise exception 'stage_data must be a JSON object';
  end if;
  if pg_column_size(new.stage_data) > 32768 then
    raise exception 'stage_data is too large';
  end if;

  if new.stage_number = 1 then
    if new.stage_data->>'type' is distinct from 'true_false'
       or jsonb_typeof(new.stage_data->'statement') is distinct from 'string'
       or char_length(new.stage_data->>'statement') not between 10 and 500 then
      raise exception 'invalid true/false stage';
    end if;
    if (tg_op = 'INSERT' or new.stage_data ? 'correctAnswer')
       and jsonb_typeof(new.stage_data->'correctAnswer') is distinct from 'boolean' then
      raise exception 'invalid true/false answer key';
    end if;
  elsif new.stage_number in (2, 3) then
    if (new.stage_number = 2 and new.stage_data->>'type' is distinct from 'image_select')
       or (new.stage_number = 3 and new.stage_data->>'type' is distinct from 'lab_sequence') then
      raise exception 'invalid stage type';
    end if;
    if new.stage_number = 2 and (jsonb_typeof(new.stage_data->'question') is distinct from 'string'
       or char_length(new.stage_data->>'question') not between 8 and 300) then
      raise exception 'invalid stage question';
    end if;
    if new.stage_number = 3 and (jsonb_typeof(new.stage_data->'title') is distinct from 'string'
       or char_length(new.stage_data->>'title') not between 5 and 200
       or jsonb_typeof(new.stage_data->'instructions') is distinct from 'string'
       or char_length(new.stage_data->>'instructions') not between 1 and 300) then
      raise exception 'invalid sequence stage';
    end if;
    v_options := new.stage_data->'options';
    if jsonb_typeof(v_options) is distinct from 'array' then
      raise exception 'stage options must be an array';
    end if;
    if jsonb_array_length(v_options) <> 3 then
      raise exception 'each choice stage must contain exactly three options';
    end if;
    for v_option in select value from jsonb_array_elements(v_options) loop
      if jsonb_typeof(v_option) is distinct from 'object' then
        raise exception 'invalid stage option';
      end if;
      if jsonb_typeof(v_option->'title') is distinct from 'string'
         and jsonb_typeof(v_option->'label') is distinct from 'string' then
        raise exception 'invalid stage option text';
      end if;
      v_option_text := coalesce(v_option->>'title', v_option->>'label', '');
      if char_length(v_option_text) not between 1 and 500 then
        raise exception 'invalid stage option length';
      end if;
    end loop;
    if (tg_op = 'INSERT' or new.stage_data ? 'correct') then
      if jsonb_typeof(new.stage_data->'correct') is distinct from 'number' then
        raise exception 'correct answer index must be numeric';
      end if;
      v_correct := (new.stage_data->>'correct')::numeric;
      if v_correct not between 0 and 2 or trunc(v_correct) <> v_correct then
        raise exception 'correct answer index must be 0, 1 or 2';
      end if;
    end if;
  else
    raise exception 'invalid stage number';
  end if;
  return new;
end;
$$;
revoke all on function public.validate_nexus_quiz_stage() from public, anon, authenticated;
drop trigger if exists validate_nexus_quiz_stage_before_write on public.quiz_stages;
create trigger validate_nexus_quiz_stage_before_write
before insert or update on public.quiz_stages
for each row execute procedure public.validate_nexus_quiz_stage();

-- After the parent stage row exists, move its answer key to the private table and
-- remove the sensitive property from public.quiz_stages in the same transaction.
create or replace function public.protect_nexus_quiz_stage_answer()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, private, pg_temp
as $$
declare
  v_answer jsonb;
  v_key text;
begin
  v_key := case when new.stage_number = 1 then 'correctAnswer' else 'correct' end;
  if not (new.stage_data ? v_key) then return new; end if;
  v_answer := new.stage_data->v_key;
  insert into private.quiz_stage_answers(quiz_id, stage_number, correct_answer, updated_at)
    values (new.quiz_id, new.stage_number, v_answer, now())
    on conflict (quiz_id, stage_number) do update
      set correct_answer = excluded.correct_answer, updated_at = now();
  update public.quiz_stages
    set stage_data = stage_data - v_key
    where id = new.id;
  return new;
end;
$$;
revoke all on function public.protect_nexus_quiz_stage_answer() from public, anon, authenticated;
drop trigger if exists protect_nexus_quiz_stage_answer_after_write on public.quiz_stages;
create trigger protect_nexus_quiz_stage_answer_after_write
  after insert or update on public.quiz_stages
  for each row execute procedure public.protect_nexus_quiz_stage_answer();

-- Enable RLS and apply minimum client permissions.
alter table public.friend_requests enable row level security;
alter table public.friendships enable row level security;
alter table public.messages enable row level security;
alter table public.global_chat enable row level security;
alter table public.quiz_comments enable row level security;
alter table public.quiz_votes enable row level security;
alter table public.notifications enable row level security;
alter table public.quiz_attempts enable row level security;
alter table public.quiz_attempt_events enable row level security;

revoke all on public.friend_requests, public.friendships, public.messages, public.global_chat,
  public.quiz_comments, public.quiz_votes, public.notifications, public.quiz_attempts,
  public.quiz_attempt_events from anon, authenticated;

-- Friend requests: only sender creates; recipient accepts/rejects; sender can cancel.
grant select on public.friend_requests to authenticated;
grant insert (sender_id, recipient_id) on public.friend_requests to authenticated;
grant update (status) on public.friend_requests to authenticated;
create policy "participants read friend requests" on public.friend_requests
  for select to authenticated using (auth.uid() in (sender_id, recipient_id));
create policy "users send own friend requests" on public.friend_requests
  for insert to authenticated with check (
    auth.uid() = sender_id and status = 'pending' and sender_id <> recipient_id and
    not exists (select 1 from public.friendships f where
      (f.user_low = sender_id and f.user_high = recipient_id) or
      (f.user_low = recipient_id and f.user_high = sender_id))
  );
create policy "recipient responds to pending request" on public.friend_requests
  for update to authenticated using (auth.uid() = recipient_id and status = 'pending')
  with check (auth.uid() = recipient_id and status in ('accepted','rejected'));
create policy "sender cancels pending request" on public.friend_requests
  for update to authenticated using (auth.uid() = sender_id and status = 'pending')
  with check (auth.uid() = sender_id and status = 'cancelled');

-- The backend creates friendship rows only after a request has been accepted.
grant select on public.friendships to authenticated;
create policy "friends read their own friendship rows" on public.friendships
  for select to authenticated using (auth.uid() in (user_low, user_high));

-- Private messages: only between two users with an accepted friendship.
grant select on public.messages to authenticated;
grant insert (sender_id, recipient_id, body) on public.messages to authenticated;
grant update (read_at) on public.messages to authenticated;
create policy "participants read private messages" on public.messages
  for select to authenticated using (auth.uid() in (sender_id, recipient_id));
create policy "sender writes message to friend" on public.messages
  for insert to authenticated with check (
    auth.uid() = sender_id and exists (
      select 1 from public.friendships f
      where (f.user_low = sender_id and f.user_high = recipient_id)
         or (f.user_low = recipient_id and f.user_high = sender_id)
    )
  );
create policy "recipient marks message as read" on public.messages
  for update to authenticated using (auth.uid() = recipient_id)
  with check (auth.uid() = recipient_id);

-- Global chat: public read, authenticated self-posting. Add moderation/rate-limits at backend too.
grant select on public.global_chat to anon, authenticated;
grant insert (sender_id, body) on public.global_chat to authenticated;
create policy "global chat is publicly readable" on public.global_chat
  for select to anon, authenticated using (true);
create policy "users post as themselves" on public.global_chat
  for insert to authenticated with check (auth.uid() = sender_id);

-- Quiz comments and votes: public read for active quizzes, ownership checks for writes.
grant select on public.quiz_comments, public.quiz_votes to anon, authenticated;
grant insert (quiz_id, author_id, body) on public.quiz_comments to authenticated;
grant delete on public.quiz_comments to authenticated;
create policy "comments visible with quiz" on public.quiz_comments
  for select to anon, authenticated using (exists (
    select 1 from public.community_quizzes q where q.id = quiz_id and (q.is_active or q.creator_id = auth.uid())
  ));
create policy "users comment as themselves" on public.quiz_comments
  for insert to authenticated with check (auth.uid() = author_id and exists (
    select 1 from public.community_quizzes q where q.id = quiz_id and q.is_active
  ));
create policy "authors delete own comments" on public.quiz_comments
  for delete to authenticated using (auth.uid() = author_id);

grant insert (quiz_id, voter_id, vote) on public.quiz_votes to authenticated;
grant update (vote) on public.quiz_votes to authenticated;
grant delete on public.quiz_votes to authenticated;
create policy "votes visible with quiz" on public.quiz_votes
  for select to anon, authenticated using (exists (
    select 1 from public.community_quizzes q where q.id = quiz_id and (q.is_active or q.creator_id = auth.uid())
  ));
create policy "users vote once on another creator quiz" on public.quiz_votes
  for insert to authenticated with check (auth.uid() = voter_id and exists (
    select 1 from public.community_quizzes q where q.id = quiz_id and q.is_active and q.creator_id <> auth.uid()
  ));
create policy "users update their own vote" on public.quiz_votes
  for update to authenticated using (auth.uid() = voter_id and exists (
    select 1 from public.community_quizzes q where q.id = quiz_id and q.is_active and q.creator_id <> auth.uid()
  )) with check (auth.uid() = voter_id and exists (
    select 1 from public.community_quizzes q where q.id = quiz_id and q.is_active and q.creator_id <> auth.uid()
  ));
create policy "users remove their own vote" on public.quiz_votes
  for delete to authenticated using (auth.uid() = voter_id);

-- Notifications are private; only trusted server functions create them.
grant select on public.notifications to authenticated;
grant update (is_read) on public.notifications to authenticated;
create policy "users read their notifications" on public.notifications
  for select to authenticated using (auth.uid() = recipient_id);
create policy "users mark own notifications read" on public.notifications
  for update to authenticated using (auth.uid() = recipient_id)
  with check (auth.uid() = recipient_id);

-- Attempts are read-only to the owner; writes are exclusively server-side.
grant select on public.quiz_attempts to authenticated;
create policy "users read their own completed stages" on public.quiz_attempts
  for select to authenticated using (auth.uid() = user_id);

-- The client cannot create fake completion/attempt records or write token balances.
-- The Edge Function authenticates the user, then calls this RPC with service_role.
create or replace function public.complete_community_quiz_stage(
  p_user_id uuid,
  p_quiz_id uuid,
  p_stage_number smallint,
  p_answer jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_creator uuid;
  v_active boolean;
  v_stage jsonb;
  v_expected jsonb;
  v_rank smallint;
  v_multiplier numeric;
  v_base_reward bigint;
  v_reward bigint;
  v_tokens bigint;
  v_earned bigint;
  v_inserted integer;
  v_recent_count integer;
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'permission denied' using errcode = '42501';
  end if;
  if p_user_id is null or p_quiz_id is null or p_stage_number is null or p_stage_number not between 1 and 3 then
    raise exception 'invalid request' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtext(p_user_id::text || ':' || p_quiz_id::text));
  select count(*) into v_recent_count from public.quiz_attempt_events
    where user_id = p_user_id and quiz_id = p_quiz_id and created_at > now() - interval '1 minute';
  if v_recent_count >= 20 then
    return jsonb_build_object('success', false, 'code', 'rate_limited');
  end if;

  select creator_id, is_active into v_creator, v_active
    from public.community_quizzes where id = p_quiz_id;
  if not found or not v_active then
    return jsonb_build_object('success', false, 'code', 'quiz_unavailable');
  end if;
  if p_stage_number > 1 and not exists (
    select 1 from public.quiz_attempts
    where user_id = p_user_id and quiz_id = p_quiz_id and stage_number = p_stage_number - 1
  ) then
    return jsonb_build_object('success', false, 'code', 'previous_stage_required');
  end if;

  select stage_data into v_stage from public.quiz_stages
    where quiz_id = p_quiz_id and stage_number = p_stage_number;
  if not found then return jsonb_build_object('success', false, 'code', 'stage_unavailable'); end if;
  select correct_answer into v_expected from private.quiz_stage_answers
    where quiz_id = p_quiz_id and stage_number = p_stage_number;
  if not found then return jsonb_build_object('success', false, 'code', 'answer_key_unavailable'); end if;

  if p_stage_number = 1 then
    if jsonb_typeof(p_answer) is distinct from 'boolean' or p_answer is distinct from v_expected then
      insert into public.quiz_attempt_events(user_id, quiz_id, stage_number, was_correct)
      values (p_user_id, p_quiz_id, p_stage_number, false);
      return jsonb_build_object('success', false, 'code', 'incorrect_answer');
    end if;
  else
    if jsonb_typeof(p_answer) is distinct from 'number' or p_answer is distinct from v_expected or
       (p_answer #>> '{}') !~ '^[0-2]$' then
      insert into public.quiz_attempt_events(user_id, quiz_id, stage_number, was_correct)
      values (p_user_id, p_quiz_id, p_stage_number, false);
      return jsonb_build_object('success', false, 'code', 'incorrect_answer');
    end if;
  end if;

  insert into public.quiz_attempt_events(user_id, quiz_id, stage_number, was_correct)
    values (p_user_id, p_quiz_id, p_stage_number, true);
  insert into public.quiz_attempts(user_id, quiz_id, stage_number, reward_tokens)
    values (p_user_id, p_quiz_id, p_stage_number, 0)
    on conflict (user_id, quiz_id, stage_number) do nothing;
  get diagnostics v_inserted = row_count;
  if v_inserted = 0 then
    return jsonb_build_object('success', true, 'already_completed', true, 'reward_tokens', 0);
  end if;

  select tokens, earned_tokens, rank into v_tokens, v_earned, v_rank
    from public.user_progress where user_id = p_user_id for update;
  if not found then raise exception 'progress record missing'; end if;

  v_multiplier := case v_rank
    when 0 then 1.00 when 1 then 1.25 when 2 then 1.50 when 3 then 2.00
    when 4 then 2.50 when 5 then 3.00 when 6 then 3.50 when 7 then 4.00
    when 8 then 5.00 when 9 then 6.00 when 10 then 8.00 else 1.00 end;
  v_base_reward := case p_stage_number when 1 then 5 when 2 then 10 when 3 then 20 end;
  v_reward := case when v_creator = p_user_id then 0 else round(v_base_reward * v_multiplier)::bigint end;

  update public.user_progress
    set tokens = tokens + v_reward,
        earned_tokens = earned_tokens + v_reward,
        updated_at = now()
    where user_id = p_user_id;
  update public.quiz_attempts set reward_tokens = v_reward
    where user_id = p_user_id and quiz_id = p_quiz_id and stage_number = p_stage_number;
  if v_reward > 0 then
    insert into public.token_transactions(user_id, amount, reason, reference_id)
      values (p_user_id, v_reward, 'community_quiz_stage', p_quiz_id::text || ':' || p_stage_number::text);
  end if;
  return jsonb_build_object('success', true, 'already_completed', false, 'reward_tokens', v_reward);
end;
$$;
revoke all on function public.complete_community_quiz_stage(uuid, uuid, smallint, jsonb) from public, anon, authenticated;
grant execute on function public.complete_community_quiz_stage(uuid, uuid, smallint, jsonb) to service_role;

-- Only backend code creates friendships, notifications, attempts and token transactions.
grant all on public.friend_requests, public.friendships, public.messages, public.global_chat,
  public.quiz_comments, public.quiz_votes, public.notifications, public.quiz_attempts,
  public.quiz_attempt_events to service_role;

-- Convert an accepted request into a canonical friendship row. The trigger runs
-- with backend ownership; clients cannot insert friendship rows themselves.
create or replace function public.create_nexus_friendship_after_accept()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
begin
  if new.status = 'accepted' and old.status = 'pending' then
    insert into public.friendships(user_low, user_high)
      values (least(new.sender_id, new.recipient_id), greatest(new.sender_id, new.recipient_id))
      on conflict do nothing;
  end if;
  return new;
end;
$$;
revoke all on function public.create_nexus_friendship_after_accept() from public, anon, authenticated;
drop trigger if exists create_nexus_friendship_on_accept on public.friend_requests;
create trigger create_nexus_friendship_on_accept
after update of status on public.friend_requests
for each row execute procedure public.create_nexus_friendship_after_accept();

-- Database-enforced write rate limits protect the public chat and user-generated content
-- even when a client skips the website UI. Edge-level abuse monitoring is still recommended.
create or replace function public.enforce_nexus_write_rate_limit()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_actor uuid;
  v_window interval;
  v_limit integer;
  v_count integer;
  v_scope text;
begin
  if tg_table_name = 'global_chat' then
    v_actor := new.sender_id; v_window := interval '1 minute'; v_limit := 10; v_scope := 'global';
  elsif tg_table_name = 'messages' then
    v_actor := new.sender_id; v_window := interval '1 minute'; v_limit := 30; v_scope := 'messages';
  elsif tg_table_name = 'quiz_comments' then
    v_actor := new.author_id; v_window := interval '1 minute'; v_limit := 8; v_scope := 'comments';
  elsif tg_table_name = 'friend_requests' then
    v_actor := new.sender_id; v_window := interval '1 hour'; v_limit := 20; v_scope := 'friend_requests';
  elsif tg_table_name = 'community_quizzes' then
    v_actor := new.creator_id; v_window := interval '1 day'; v_limit := 5; v_scope := 'community_quizzes';
  else
    return new;
  end if;

  perform pg_advisory_xact_lock(hashtext(v_actor::text || ':' || v_scope));
  if tg_table_name = 'global_chat' then
    select count(*) into v_count from public.global_chat where sender_id = v_actor and created_at > now() - v_window;
  elsif tg_table_name = 'messages' then
    select count(*) into v_count from public.messages where sender_id = v_actor and created_at > now() - v_window;
  elsif tg_table_name = 'quiz_comments' then
    select count(*) into v_count from public.quiz_comments where author_id = v_actor and created_at > now() - v_window;
  elsif tg_table_name = 'friend_requests' then
    select count(*) into v_count from public.friend_requests where sender_id = v_actor and created_at > now() - v_window;
  else
    select count(*) into v_count from public.community_quizzes where creator_id = v_actor and created_at > now() - v_window;
  end if;
  if v_count >= v_limit then
    raise exception 'rate limit exceeded' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke all on function public.enforce_nexus_write_rate_limit() from public, anon, authenticated;
drop trigger if exists nexus_global_chat_rate_limit on public.global_chat;
create trigger nexus_global_chat_rate_limit before insert on public.global_chat
for each row execute procedure public.enforce_nexus_write_rate_limit();
drop trigger if exists nexus_messages_rate_limit on public.messages;
create trigger nexus_messages_rate_limit before insert on public.messages
for each row execute procedure public.enforce_nexus_write_rate_limit();
drop trigger if exists nexus_quiz_comments_rate_limit on public.quiz_comments;
create trigger nexus_quiz_comments_rate_limit before insert on public.quiz_comments
for each row execute procedure public.enforce_nexus_write_rate_limit();
drop trigger if exists nexus_friend_requests_rate_limit on public.friend_requests;
create trigger nexus_friend_requests_rate_limit before insert on public.friend_requests
for each row execute procedure public.enforce_nexus_write_rate_limit();


drop trigger if exists nexus_community_quizzes_rate_limit on public.community_quizzes;
create trigger nexus_community_quizzes_rate_limit before insert on public.community_quizzes
for each row execute procedure public.enforce_nexus_write_rate_limit();
