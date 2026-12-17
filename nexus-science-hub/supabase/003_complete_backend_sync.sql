-- NEXUS Science Hub: full backend sync, server-authoritative economy,
-- global account numbering, leaderboard RPCs, and social notifications.
-- Apply AFTER 001_security_foundation.sql and 002_social_and_rewards.sql.

-- 1. Global account numbering and GIF profile fields on public.profiles
create sequence if not exists public.nexus_account_number_seq start with 2;

alter table public.profiles
  add column if not exists creation_number bigint,
  add column if not exists avatar_gif_url text,
  add column if not exists cover_gif_url text;

update public.profiles
set creation_number = nextval('public.nexus_account_number_seq')
where creation_number is null;

alter table public.profiles
  alter column creation_number set default nextval('public.nexus_account_number_seq'),
  alter column creation_number set not null;

create unique index if not exists profiles_creation_number_uidx
  on public.profiles(creation_number);

alter table public.profiles
  drop constraint if exists profiles_avatar_gif_url_check,
  add constraint profiles_avatar_gif_url_check check (
    avatar_gif_url is null or (
      char_length(avatar_gif_url) <= 2048
      and avatar_gif_url ~* '^https://[^/@\s]+/[^?\s]*\.gif$'
    )
  );

alter table public.profiles
  drop constraint if exists profiles_cover_gif_url_check,
  add constraint profiles_cover_gif_url_check check (
    cover_gif_url is null or (
      char_length(cover_gif_url) <= 2048
      and cover_gif_url ~* '^https://[^/@\s]+/[^?\s]*\.gif$'
    )
  );

revoke all on public.profiles from anon, authenticated;
grant select (id, display_name, avatar_path, cover_path, avatar_gif_url, cover_gif_url, creation_number, created_at)
  on public.profiles to anon, authenticated;
grant insert (id, display_name) on public.profiles to authenticated;
grant update (display_name, avatar_path, cover_path, avatar_gif_url, cover_gif_url)
  on public.profiles to authenticated;

-- Update new user trigger to ensure sequential creation_number and progress row
create or replace function public.handle_new_nexus_user()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
begin
  insert into public.profiles (id, display_name, creation_number)
  values (
    new.id,
    coalesce(nullif(left(trim(new.raw_user_meta_data ->> 'display_name'), 40), ''), 'Investigador'),
    nextval('public.nexus_account_number_seq')
  )
  on conflict (id) do nothing;

  insert into public.user_progress (user_id, tokens, earned_tokens, rank)
  values (new.id, 20, 20, 0)
  on conflict (user_id) do nothing;
  return new;
end;
$$;
revoke all on function public.handle_new_nexus_user() from public, anon, authenticated;

-- 2. Extend public.user_progress (client remains SELECT-only; server RPCs mutate state)
alter table public.user_progress
  add column if not exists spent_tokens bigint not null default 0 check (spent_tokens >= 0),
  add column if not exists unlocked_articles text[] not null default '{}'::text[],
  add column if not exists done_stages jsonb not null default '{}'::jsonb,
  add column if not exists achievements jsonb not null default '{}'::jsonb,
  add column if not exists shop_inventory jsonb not null default '{"m":[],"f":[]}'::jsonb,
  add column if not exists fails integer not null default 0 check (fails >= 0),
  add column if not exists talks integer not null default 0 check (talks >= 0);

-- 3. Authoritative catalogs (read-only to clients)
create table if not exists public.official_articles_catalog (
  id text primary key,
  category text not null,
  tokens_cost bigint not null check (tokens_cost >= 0),
  min_rank smallint not null default 0 check (min_rank between 0 and 10),
  stage1_reward bigint not null check (stage1_reward >= 0),
  stage2_reward bigint not null check (stage2_reward >= 0),
  stage3_reward bigint not null check (stage3_reward >= 0)
);

insert into public.official_articles_catalog (id, category, tokens_cost, min_rank, stage1_reward, stage2_reward, stage3_reward)
values
  ('art-ast-1', 'Astronomía', 0, 0, 10, 20, 40),
  ('art-ast-2', 'Astronomía', 40, 2, 15, 30, 60),
  ('art-ast-3', 'Astronomía', 100, 2, 20, 40, 80),
  ('art-ast-4', 'Astronomía', 200, 3, 30, 60, 120),
  ('art-phy-1', 'Física', 0, 0, 10, 20, 40),
  ('art-phy-2', 'Física', 50, 2, 15, 30, 60),
  ('art-phy-3', 'Física', 120, 2, 20, 40, 90),
  ('art-phy-4', 'Física', 220, 3, 35, 70, 140),
  ('art-bio-1', 'Biología', 0, 0, 10, 20, 40),
  ('art-bio-2', 'Biología', 60, 2, 15, 30, 60),
  ('art-bio-3', 'Biología', 130, 2, 25, 50, 100),
  ('art-bio-4', 'Biología', 240, 3, 35, 70, 140),
  ('art-neu-1', 'Neurociencia', 0, 0, 10, 20, 40),
  ('art-neu-2', 'Neurociencia', 70, 2, 15, 30, 60),
  ('art-neu-3', 'Neurociencia', 150, 2, 25, 50, 100),
  ('art-neu-4', 'Neurociencia', 300, 3, 40, 80, 160),
  ('art-cot-1', 'Ciencia Cotidiana', 0, 0, 10, 20, 40),
  ('art-cot-2', 'Ciencia Cotidiana', 0, 0, 10, 20, 40),
  ('art-cot-3', 'Ciencia Cotidiana', 30, 0, 10, 20, 40),
  ('art-cot-4', 'Ciencia Cotidiana', 20, 0, 10, 20, 40),
  ('art-cot-5', 'Ciencia Cotidiana', 30, 0, 10, 20, 40),
  ('art-cot-6', 'Ciencia Cotidiana', 40, 0, 10, 20, 40)
on conflict (id) do update set
  category = excluded.category,
  tokens_cost = excluded.tokens_cost,
  min_rank = excluded.min_rank,
  stage1_reward = excluded.stage1_reward,
  stage2_reward = excluded.stage2_reward,
  stage3_reward = excluded.stage3_reward;

create table if not exists public.ranks_catalog (
  rank smallint primary key check (rank between 0 and 10),
  name text not null,
  cost bigint not null check (cost >= 0),
  multiplier numeric(4,2) not null check (multiplier >= 1),
  discount_pct smallint not null check (discount_pct between 0 and 50)
);

insert into public.ranks_catalog (rank, name, cost, multiplier, discount_pct)
values
  (0, 'Novato Cósmico', 0, 1.00, 0),
  (1, 'Aprendiz Estelar', 20, 1.25, 0),
  (2, 'Investigador Senior', 50, 1.50, 5),
  (3, 'Científico Orbital', 100, 2.00, 10),
  (4, 'Analista Nebular', 160, 2.50, 12),
  (5, 'Físico Cuántico', 240, 3.00, 15),
  (6, 'Maestro Cuántico', 340, 3.50, 18),
  (7, 'Arquitecto Estelar', 460, 4.00, 21),
  (8, 'Guardián del Nexus', 620, 5.00, 24),
  (9, 'Sabio Galáctico', 800, 6.00, 27),
  (10, 'Leyenda del Cosmos', 1000, 8.00, 30)
on conflict (rank) do update set
  name = excluded.name,
  cost = excluded.cost,
  multiplier = excluded.multiplier,
  discount_pct = excluded.discount_pct;

create table if not exists public.shop_items_catalog (
  id text primary key,
  item_type text not null check (item_type in ('m', 'f')),
  name text not null,
  base_price bigint not null check (base_price > 0),
  haggle boolean not null default false
);

insert into public.shop_items_catalog (id, item_type, name, base_price, haggle)
values
  ('m-axo', 'm', 'Ajolote', 90, true),
  ('m-jelly', 'm', 'Medusa luna', 110, true),
  ('m-tardi', 'm', 'Tardígrado', 70, false),
  ('m-naut', 'm', 'Nautilo', 100, true),
  ('m-crys', 'm', 'Cristal de cuarzo', 60, false),
  ('f0', 'f', 'Dato curioso #1', 10, true),
  ('f1', 'f', 'Dato curioso #2', 10, false),
  ('f2', 'f', 'Dato curioso #3', 10, false),
  ('f3', 'f', 'Dato curioso #4', 15, true),
  ('f4', 'f', 'Dato curioso #5', 15, false),
  ('f5', 'f', 'Dato curioso #6', 15, false),
  ('f6', 'f', 'Dato curioso #7', 20, true),
  ('f7', 'f', 'Dato curioso #8', 20, false),
  ('f8', 'f', 'Dato curioso #9', 20, false),
  ('f9', 'f', 'Dato curioso #10', 25, true)
on conflict (id) do update set
  item_type = excluded.item_type,
  name = excluded.name,
  base_price = excluded.base_price,
  haggle = excluded.haggle;

alter table public.official_articles_catalog enable row level security;
alter table public.ranks_catalog enable row level security;
alter table public.shop_items_catalog enable row level security;

revoke all on public.official_articles_catalog, public.ranks_catalog, public.shop_items_catalog from anon, authenticated;
grant select on public.official_articles_catalog, public.ranks_catalog, public.shop_items_catalog to anon, authenticated;

drop policy if exists "official catalog is readable" on public.official_articles_catalog;
create policy "official catalog is readable" on public.official_articles_catalog
  for select to anon, authenticated using (true);
drop policy if exists "ranks catalog is readable" on public.ranks_catalog;
create policy "ranks catalog is readable" on public.ranks_catalog
  for select to anon, authenticated using (true);
drop policy if exists "shop catalog is readable" on public.shop_items_catalog;
create policy "shop catalog is readable" on public.shop_items_catalog
  for select to anon, authenticated using (true);

-- 4. Notifications delete support and missing performance indexes
grant delete on public.notifications to authenticated;
drop policy if exists "users delete their notifications" on public.notifications;
create policy "users delete their notifications" on public.notifications
  for delete to authenticated using ((select auth.uid()) = recipient_id);

create index if not exists community_quizzes_active_created_idx
  on public.community_quizzes(is_active, created_at desc);
create index if not exists token_transactions_user_created_idx
  on public.token_transactions(user_id, created_at desc);
create index if not exists friend_requests_recipient_status_idx
  on public.friend_requests(recipient_id, status);
create index if not exists friend_requests_sender_status_idx
  on public.friend_requests(sender_id, status);
create index if not exists quiz_comments_author_idx
  on public.quiz_comments(author_id);
create index if not exists quiz_votes_voter_idx
  on public.quiz_votes(voter_id);
create index if not exists quiz_attempts_quiz_idx
  on public.quiz_attempts(quiz_id);

-- Harden Supabase's helper event trigger function from direct RPC invocation
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;

-- 5. Keep done_stages synced inside complete_community_quiz_stage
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
        done_stages = jsonb_set(coalesce(done_stages, '{}'::jsonb), array[p_quiz_id::text || '_' || p_stage_number::text], 'true'::jsonb, true),
        fails = 0,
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

-- 6. Internal achievement evaluator (not callable directly by clients)
create or replace function private.sync_user_achievements(p_user_id uuid, p_disc numeric default 0)
returns text[]
language plpgsql
security definer
set search_path = pg_catalog, public, private, pg_temp
as $$
declare
  v_prog public.user_progress%rowtype;
  v_ach jsonb;
  v_done_count integer;
  v_unlocked_count integer;
  v_premium_total integer;
  v_cat_count integer;
  v_has_perfect boolean := false;
  v_models_count integer;
  v_items_count integer;
  v_now bigint := floor(extract(epoch from clock_timestamp()) * 1000)::bigint;
  v_new text[] := '{}'::text[];
  v_title text;
  v_body text;
begin
  select * into v_prog from public.user_progress where user_id = p_user_id for update;
  if not found then return v_new; end if;

  v_ach := coalesce(v_prog.achievements, '{}'::jsonb);
  select count(*) into v_done_count from jsonb_object_keys(coalesce(v_prog.done_stages, '{}'::jsonb));
  v_unlocked_count := coalesce(array_length(v_prog.unlocked_articles, 1), 0);
  select count(*) into v_premium_total from public.official_articles_catalog where tokens_cost > 0;

  select count(distinct coalesce(o.category, c.category)) into v_cat_count
  from jsonb_object_keys(coalesce(v_prog.done_stages, '{}'::jsonb)) as k(key_text)
  left join public.official_articles_catalog o on o.id = split_part(k.key_text, '_', 1)
  left join public.community_quizzes c on c.id::text = split_part(k.key_text, '_', 1)
  where coalesce(o.category, c.category) is not null;

  select exists (
    select 1
    from (
      select split_part(k.key_text, '_', 1) as art_id,
             array_agg(distinct split_part(k.key_text, '_', 2)) as stages
      from jsonb_object_keys(coalesce(v_prog.done_stages, '{}'::jsonb)) as k(key_text)
      group by 1
    ) s
    where s.stages @> array['1', '2', '3']
  ) into v_has_perfect;

  v_models_count := coalesce(jsonb_array_length(coalesce(v_prog.shop_inventory->'m', '[]'::jsonb)), 0);
  v_items_count := v_models_count + coalesce(jsonb_array_length(coalesce(v_prog.shop_inventory->'f', '[]'::jsonb)), 0);

  if not (v_ach ? 'first_step') and v_done_count >= 1 then v_new := array_append(v_new, 'first_step'); end if;
  if not (v_ach ? 'explorer') and v_unlocked_count >= 1 then v_new := array_append(v_new, 'explorer'); end if;
  if not (v_ach ? 'collector') and v_unlocked_count >= 3 then v_new := array_append(v_new, 'collector'); end if;
  if not (v_ach ? 'curator') and v_premium_total > 0 and v_unlocked_count >= v_premium_total then v_new := array_append(v_new, 'curator'); end if;
  if not (v_ach ? 'perfect') and v_has_perfect then v_new := array_append(v_new, 'perfect'); end if;
  if not (v_ach ? 'scholar') and v_done_count >= 10 then v_new := array_append(v_new, 'scholar'); end if;
  if not (v_ach ? 'polymath') and v_cat_count >= 4 then v_new := array_append(v_new, 'polymath'); end if;
  if not (v_ach ? 'saver') and v_prog.tokens >= 200 then v_new := array_append(v_new, 'saver'); end if;
  if not (v_ach ? 'senior') and v_prog.earned_tokens >= 100 then v_new := array_append(v_new, 'senior'); end if;
  if not (v_ach ? 'master') and v_prog.earned_tokens >= 300 then v_new := array_append(v_new, 'master'); end if;
  if not (v_ach ? 'shopper') and v_items_count >= 1 then v_new := array_append(v_new, 'shopper'); end if;
  if not (v_ach ? 'zoo') and v_models_count >= 3 then v_new := array_append(v_new, 'zoo'); end if;
  if not (v_ach ? 'haggler') and p_disc >= 0.25 then v_new := array_append(v_new, 'haggler'); end if;
  if not (v_ach ? 'friend') and v_prog.talks >= 10 then v_new := array_append(v_new, 'friend'); end if;

  if array_length(v_new, 1) > 0 then
    foreach v_title in array v_new loop
      v_ach := jsonb_set(v_ach, array[v_title], to_jsonb(v_now), true);
      v_body := case v_title
        when 'first_step' then 'Supera tu primer nivel de quiz.'
        when 'explorer' then 'Desbloquea tu primer artículo premium.'
        when 'collector' then 'Desbloquea 3 artículos premium.'
        when 'curator' then 'Desbloquea todos los artículos premium.'
        when 'perfect' then 'Supera los 3 niveles de un mismo artículo.'
        when 'scholar' then 'Supera 10 niveles en total.'
        when 'polymath' then 'Supera niveles en las 4 áreas científicas.'
        when 'saver' then 'Ten 200 Tokens a la vez.'
        when 'senior' then 'Alcanza 100 Tokens ganados.'
        when 'master' then 'Alcanza 300 Tokens ganados.'
        when 'shopper' then 'Compra algo en la tienda de NEXI.'
        when 'zoo' then 'Consigue 3 modelos 3D.'
        when 'haggler' then 'Logra un descuento de 25% o más con NEXI.'
        when 'friend' then 'Pídele 10 consejos o palabras sabias.'
        else 'Logro desbloqueado.'
      end;
      insert into public.notifications (recipient_id, kind, title, body)
      values (
        p_user_id,
        'achievement',
        case v_title
          when 'first_step' then 'Primer paso'
          when 'explorer' then 'Explorador'
          when 'collector' then 'Coleccionista'
          when 'curator' then 'Curador del Nexus'
          when 'perfect' then 'Perfeccionista'
          when 'scholar' then 'Erudito'
          when 'polymath' then 'Polímata'
          when 'saver' then 'Ahorrador'
          when 'senior' then 'Investigador Senior'
          when 'master' then 'Maestro Cuántico'
          when 'shopper' then 'Cliente curioso'
          when 'zoo' then 'Zoológico de bolsillo'
          when 'haggler' then 'Maestro del regateo'
          when 'friend' then 'Amigo de NEXI'
          else v_title
        end,
        v_body
      );
    end loop;

    update public.user_progress
    set achievements = v_ach, updated_at = now()
    where user_id = p_user_id;
  end if;
  return v_new;
end;
$$;
revoke all on function private.sync_user_achievements(uuid, numeric) from public, anon, authenticated;

-- 7. Server-authoritative gameplay & economy RPCs for authenticated users
create or replace function public.complete_official_quiz_stage(
  p_article_id text,
  p_stage_number smallint
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, private, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_art public.official_articles_catalog%rowtype;
  v_prog public.user_progress%rowtype;
  v_mult numeric;
  v_base bigint;
  v_reward bigint;
  v_key text;
  v_new_ach text[];
begin
  if v_uid is null then raise exception 'unauthorized' using errcode = '42501'; end if;
  if p_stage_number not between 1 and 3 then raise exception 'invalid stage' using errcode = '22023'; end if;

  select * into v_art from public.official_articles_catalog where id = p_article_id;
  if not found then return jsonb_build_object('success', false, 'code', 'article_not_found'); end if;

  select * into v_prog from public.user_progress where user_id = v_uid for update;
  if not found then raise exception 'progress record missing'; end if;

  if v_art.tokens_cost > 0 and not (v_art.id = any(coalesce(v_prog.unlocked_articles, '{}'::text[]))) then
    return jsonb_build_object('success', false, 'code', 'article_locked');
  end if;

  v_key := v_art.id || '_' || p_stage_number::text;
  if coalesce(v_prog.done_stages, '{}'::jsonb) ? v_key then
    return jsonb_build_object('success', true, 'already_completed', true, 'reward_tokens', 0, 'new_achievements', '[]'::jsonb);
  end if;

  if p_stage_number > 1 and not (coalesce(v_prog.done_stages, '{}'::jsonb) ? (v_art.id || '_' || (p_stage_number - 1)::text)) then
    return jsonb_build_object('success', false, 'code', 'previous_stage_required');
  end if;

  select multiplier into v_mult from public.ranks_catalog where rank = v_prog.rank;
  v_base := case p_stage_number when 1 then v_art.stage1_reward when 2 then v_art.stage2_reward else v_art.stage3_reward end;
  v_reward := round(v_base * coalesce(v_mult, 1.00))::bigint;

  update public.user_progress
  set tokens = tokens + v_reward,
      earned_tokens = earned_tokens + v_reward,
      done_stages = jsonb_set(coalesce(done_stages, '{}'::jsonb), array[v_key], 'true'::jsonb, true),
      fails = 0,
      updated_at = now()
  where user_id = v_uid;

  if v_reward > 0 then
    insert into public.token_transactions (user_id, amount, reason, reference_id)
    values (v_uid, v_reward, 'official_quiz_stage', v_art.id || ':' || p_stage_number::text);
  end if;

  v_new_ach := private.sync_user_achievements(v_uid, 0);
  return jsonb_build_object(
    'success', true,
    'already_completed', false,
    'reward_tokens', v_reward,
    'multiplier', coalesce(v_mult, 1.00),
    'new_achievements', to_jsonb(v_new_ach)
  );
end;
$$;
revoke all on function public.complete_official_quiz_stage(text, smallint) from public, anon;
grant execute on function public.complete_official_quiz_stage(text, smallint) to authenticated;

create or replace function public.buy_nexus_rank(p_target_rank smallint)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, private, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_prog public.user_progress%rowtype;
  v_rank public.ranks_catalog%rowtype;
  v_new_ach text[];
begin
  if v_uid is null then raise exception 'unauthorized' using errcode = '42501'; end if;
  select * into v_rank from public.ranks_catalog where rank = p_target_rank;
  if not found or p_target_rank < 1 then
    return jsonb_build_object('success', false, 'code', 'invalid_rank');
  end if;

  select * into v_prog from public.user_progress where user_id = v_uid for update;
  if not found then raise exception 'progress record missing'; end if;
  if p_target_rank <> v_prog.rank + 1 then
    return jsonb_build_object('success', false, 'code', 'must_buy_in_order');
  end if;
  if v_prog.tokens < v_rank.cost then
    return jsonb_build_object('success', false, 'code', 'insufficient_tokens', 'missing', v_rank.cost - v_prog.tokens);
  end if;

  update public.user_progress
  set tokens = tokens - v_rank.cost,
      spent_tokens = spent_tokens + v_rank.cost,
      rank = p_target_rank,
      updated_at = now()
  where user_id = v_uid;

  insert into public.token_transactions (user_id, amount, reason, reference_id)
  values (v_uid, -v_rank.cost, 'buy_rank', p_target_rank::text);

  insert into public.notifications (recipient_id, kind, title, body)
  values (v_uid, 'rank', '¡Subiste de rango!', 'Ahora eres ' || v_rank.name || ' (multiplicador x' || trim(trailing '.' from trim(trailing '0' from v_rank.multiplier::text)) || ').');

  v_new_ach := private.sync_user_achievements(v_uid, 0);
  return jsonb_build_object(
    'success', true,
    'rank', p_target_rank,
    'cost', v_rank.cost,
    'new_achievements', to_jsonb(v_new_ach)
  );
end;
$$;
revoke all on function public.buy_nexus_rank(smallint) from public, anon;
grant execute on function public.buy_nexus_rank(smallint) to authenticated;

create or replace function public.unlock_nexus_article(p_article_id text)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, private, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_art public.official_articles_catalog%rowtype;
  v_prog public.user_progress%rowtype;
  v_disc smallint;
  v_cost bigint;
  v_new_ach text[];
begin
  if v_uid is null then raise exception 'unauthorized' using errcode = '42501'; end if;
  select * into v_art from public.official_articles_catalog where id = p_article_id;
  if not found then return jsonb_build_object('success', false, 'code', 'article_not_found'); end if;

  select * into v_prog from public.user_progress where user_id = v_uid for update;
  if not found then raise exception 'progress record missing'; end if;

  if v_art.id = any(coalesce(v_prog.unlocked_articles, '{}'::text[])) then
    return jsonb_build_object('success', true, 'already_unlocked', true, 'cost', 0);
  end if;
  if v_prog.rank < v_art.min_rank then
    return jsonb_build_object('success', false, 'code', 'rank_required', 'min_rank', v_art.min_rank);
  end if;

  select discount_pct into v_disc from public.ranks_catalog where rank = v_prog.rank;
  v_cost := round(v_art.tokens_cost * (1 - coalesce(v_disc, 0) / 100.0))::bigint;
  if v_prog.tokens < v_cost then
    return jsonb_build_object('success', false, 'code', 'insufficient_tokens', 'missing', v_cost - v_prog.tokens);
  end if;

  update public.user_progress
  set tokens = tokens - v_cost,
      spent_tokens = spent_tokens + v_cost,
      unlocked_articles = array_append(coalesce(unlocked_articles, '{}'::text[]), v_art.id),
      updated_at = now()
  where user_id = v_uid;

  if v_cost > 0 then
    insert into public.token_transactions (user_id, amount, reason, reference_id)
    values (v_uid, -v_cost, 'unlock_article', v_art.id);
  end if;

  insert into public.notifications (recipient_id, kind, title, body)
  values (v_uid, 'unlock', 'Artículo desbloqueado', v_art.id);

  v_new_ach := private.sync_user_achievements(v_uid, 0);
  return jsonb_build_object('success', true, 'already_unlocked', false, 'cost', v_cost, 'new_achievements', to_jsonb(v_new_ach));
end;
$$;
revoke all on function public.unlock_nexus_article(text) from public, anon;
grant execute on function public.unlock_nexus_article(text) to authenticated;

create or replace function public.buy_nexus_shop_item(p_item_id text, p_offer_price bigint default null)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, private, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_item public.shop_items_catalog%rowtype;
  v_prog public.user_progress%rowtype;
  v_price bigint;
  v_min_floor bigint;
  v_inv jsonb;
  v_arr jsonb;
  v_disc numeric := 0;
  v_new_ach text[];
begin
  if v_uid is null then raise exception 'unauthorized' using errcode = '42501'; end if;
  select * into v_item from public.shop_items_catalog where id = p_item_id;
  if not found then return jsonb_build_object('success', false, 'code', 'item_not_found'); end if;

  v_min_floor := case when v_item.haggle then greatest(1, floor(v_item.base_price * 0.62)::bigint) else v_item.base_price end;
  if p_offer_price is null then
    v_price := v_item.base_price;
  elsif v_item.haggle and p_offer_price between v_min_floor and v_item.base_price then
    v_price := p_offer_price;
  else
    return jsonb_build_object('success', false, 'code', 'invalid_price');
  end if;

  select * into v_prog from public.user_progress where user_id = v_uid for update;
  if not found then raise exception 'progress record missing'; end if;

  v_inv := coalesce(v_prog.shop_inventory, '{"m":[],"f":[]}'::jsonb);
  v_arr := coalesce(v_inv -> v_item.item_type, '[]'::jsonb);
  if v_arr @> to_jsonb(v_item.id) then
    return jsonb_build_object('success', true, 'already_owned', true, 'price', 0);
  end if;
  if v_prog.tokens < v_price then
    return jsonb_build_object('success', false, 'code', 'insufficient_tokens', 'missing', v_price - v_prog.tokens);
  end if;

  v_arr := v_arr || to_jsonb(v_item.id);
  v_inv := jsonb_set(v_inv, array[v_item.item_type], v_arr, true);
  v_disc := 1.0 - (v_price::numeric / v_item.base_price::numeric);

  update public.user_progress
  set tokens = tokens - v_price,
      spent_tokens = spent_tokens + v_price,
      shop_inventory = v_inv,
      updated_at = now()
  where user_id = v_uid;

  insert into public.token_transactions (user_id, amount, reason, reference_id)
  values (v_uid, -v_price, 'shop_purchase', v_item.id);

  insert into public.notifications (recipient_id, kind, title, body)
  values (
    v_uid,
    'unlock',
    'Compra en la tienda',
    v_item.name || case when v_disc > 0 then ' (−' || round(v_disc * 100)::text || '%)' else '' end
  );

  v_new_ach := private.sync_user_achievements(v_uid, v_disc);
  return jsonb_build_object('success', true, 'already_owned', false, 'price', v_price, 'new_achievements', to_jsonb(v_new_ach));
end;
$$;
revoke all on function public.buy_nexus_shop_item(text, bigint) from public, anon;
grant execute on function public.buy_nexus_shop_item(text, bigint) to authenticated;

create or replace function public.record_nexus_client_event(p_event text)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, private, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_new_ach text[];
begin
  if v_uid is null then raise exception 'unauthorized' using errcode = '42501'; end if;
  if p_event = 'fail' then
    update public.user_progress set fails = fails + 1, updated_at = now() where user_id = v_uid;
  elsif p_event = 'talk' then
    update public.user_progress set talks = talks + 1, updated_at = now() where user_id = v_uid;
  elsif p_event = 'sync' then
    null;
  else
    return jsonb_build_object('success', false, 'code', 'unknown_event');
  end if;

  v_new_ach := private.sync_user_achievements(v_uid, 0);
  return jsonb_build_object('success', true, 'new_achievements', to_jsonb(v_new_ach));
end;
$$;
revoke all on function public.record_nexus_client_event(text) from public, anon;
grant execute on function public.record_nexus_client_event(text) to authenticated;

-- 8. Public leaderboard & profile lookup (no email or private data returned)
create or replace function public.get_public_leaderboard()
returns table (
  user_id uuid,
  creation_number bigint,
  display_name text,
  avatar_path text,
  cover_path text,
  avatar_gif_url text,
  cover_gif_url text,
  rank smallint,
  earned_tokens bigint,
  tokens bigint,
  levels_completed integer,
  unlocked_count integer,
  achievements jsonb,
  created_at timestamptz
)
language sql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
  select
    p.id as user_id,
    p.creation_number,
    p.display_name,
    p.avatar_path,
    p.cover_path,
    p.avatar_gif_url,
    p.cover_gif_url,
    up.rank,
    up.earned_tokens,
    up.tokens,
    coalesce((select count(*)::integer from jsonb_object_keys(coalesce(up.done_stages, '{}'::jsonb))), 0) as levels_completed,
    coalesce(array_length(up.unlocked_articles, 1), 0) as unlocked_count,
    coalesce(up.achievements, '{}'::jsonb) as achievements,
    p.created_at
  from public.profiles p
  join public.user_progress up on up.user_id = p.id
  order by up.earned_tokens desc, levels_completed desc, p.creation_number asc
  limit 200;
$$;
revoke all on function public.get_public_leaderboard() from public;
grant execute on function public.get_public_leaderboard() to anon, authenticated;

create or replace function public.get_public_profile_by_number(p_creation_number bigint)
returns table (
  user_id uuid,
  creation_number bigint,
  display_name text,
  avatar_path text,
  cover_path text,
  avatar_gif_url text,
  cover_gif_url text,
  role text,
  rank smallint,
  earned_tokens bigint,
  tokens bigint,
  levels_completed integer,
  unlocked_count integer,
  achievements jsonb,
  created_at timestamptz
)
language sql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
  select
    p.id as user_id,
    p.creation_number,
    p.display_name,
    p.avatar_path,
    p.cover_path,
    p.avatar_gif_url,
    p.cover_gif_url,
    p.role,
    up.rank,
    up.earned_tokens,
    up.tokens,
    coalesce((select count(*)::integer from jsonb_object_keys(coalesce(up.done_stages, '{}'::jsonb))), 0) as levels_completed,
    coalesce(array_length(up.unlocked_articles, 1), 0) as unlocked_count,
    coalesce(up.achievements, '{}'::jsonb) as achievements,
    p.created_at
  from public.profiles p
  join public.user_progress up on up.user_id = p.id
  where p.creation_number = p_creation_number
  limit 1;
$$;
revoke all on function public.get_public_profile_by_number(bigint) from public;
grant execute on function public.get_public_profile_by_number(bigint) to anon, authenticated;

-- 9. Atomic community quiz creation + social notification helpers
create or replace function public.create_community_quiz(
  p_title text,
  p_category text,
  p_content text,
  p_stage1 jsonb,
  p_stage2 jsonb,
  p_stage3 jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, private, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_rank smallint;
  v_quiz_id uuid;
begin
  if v_uid is null then raise exception 'unauthorized' using errcode = '42501'; end if;
  select rank into v_rank from public.user_progress where user_id = v_uid;
  if coalesce(v_rank, 0) < 10 then
    return jsonb_build_object('success', false, 'code', 'rank_10_required');
  end if;

  insert into public.community_quizzes (creator_id, title, category, content, is_active)
  values (v_uid, trim(p_title), p_category, trim(p_content), true)
  returning id into v_quiz_id;

  insert into public.quiz_stages (quiz_id, stage_number, stage_data)
  values
    (v_quiz_id, 1, p_stage1),
    (v_quiz_id, 2, p_stage2),
    (v_quiz_id, 3, p_stage3);

  return jsonb_build_object('success', true, 'quiz_id', v_quiz_id);
end;
$$;
revoke all on function public.create_community_quiz(text, text, text, jsonb, jsonb, jsonb) from public, anon;
grant execute on function public.create_community_quiz(text, text, text, jsonb, jsonb, jsonb) to authenticated;

create or replace function public.send_nexus_friend_request(p_recipient_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_sender_name text;
  v_req_id uuid;
begin
  if v_uid is null then raise exception 'unauthorized' using errcode = '42501'; end if;
  if p_recipient_id is null or p_recipient_id = v_uid then
    return jsonb_build_object('success', false, 'code', 'invalid_recipient');
  end if;
  if exists (
    select 1 from public.friendships
    where user_low = least(v_uid, p_recipient_id) and user_high = greatest(v_uid, p_recipient_id)
  ) then
    return jsonb_build_object('success', false, 'code', 'already_friends');
  end if;
  if exists (
    select 1 from public.friend_requests
    where status = 'pending' and sender_id = v_uid and recipient_id = p_recipient_id
  ) then
    return jsonb_build_object('success', false, 'code', 'already_sent');
  end if;
  if exists (
    select 1 from public.friend_requests
    where status = 'pending' and sender_id = p_recipient_id and recipient_id = v_uid
  ) then
    update public.friend_requests set status = 'accepted', updated_at = now()
    where status = 'pending' and sender_id = p_recipient_id and recipient_id = v_uid;
    select display_name into v_sender_name from public.profiles where id = v_uid;
    insert into public.notifications (recipient_id, kind, title, body, data)
    values (p_recipient_id, 'friendAccepted', 'Solicitud aceptada', coalesce(v_sender_name, 'Investigador') || ' aceptó tu solicitud de amistad.', jsonb_build_object('user_id', v_uid));
    return jsonb_build_object('success', true, 'auto_accepted', true);
  end if;

  insert into public.friend_requests (sender_id, recipient_id, status)
  values (v_uid, p_recipient_id, 'pending')
  returning id into v_req_id;

  select display_name into v_sender_name from public.profiles where id = v_uid;
  insert into public.notifications (recipient_id, kind, title, body, data)
  values (p_recipient_id, 'friendRequest', 'Nueva solicitud de amistad', coalesce(v_sender_name, 'Investigador') || ' quiere agregarte como amigo.', jsonb_build_object('user_id', v_uid, 'request_id', v_req_id));
  return jsonb_build_object('success', true, 'request_id', v_req_id);
end;
$$;
revoke all on function public.send_nexus_friend_request(uuid) from public, anon;
grant execute on function public.send_nexus_friend_request(uuid) to authenticated;

create or replace function public.respond_nexus_friend_request(p_sender_id uuid, p_accept boolean)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_my_name text;
begin
  if v_uid is null then raise exception 'unauthorized' using errcode = '42501'; end if;
  update public.friend_requests
  set status = case when p_accept then 'accepted' else 'rejected' end,
      updated_at = now()
  where sender_id = p_sender_id and recipient_id = v_uid and status = 'pending';
  if not found then
    return jsonb_build_object('success', false, 'code', 'request_not_found');
  end if;

  if p_accept then
    select display_name into v_my_name from public.profiles where id = v_uid;
    insert into public.notifications (recipient_id, kind, title, body, data)
    values (p_sender_id, 'friendAccepted', 'Solicitud aceptada', coalesce(v_my_name, 'Investigador') || ' aceptó tu solicitud de amistad.', jsonb_build_object('user_id', v_uid));
  end if;
  return jsonb_build_object('success', true, 'accepted', p_accept);
end;
$$;
revoke all on function public.respond_nexus_friend_request(uuid, boolean) from public, anon;
grant execute on function public.respond_nexus_friend_request(uuid, boolean) to authenticated;

create or replace function public.send_nexus_private_message(p_recipient_id uuid, p_body text)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_trimmed text := trim(coalesce(p_body, ''));
  v_sender_name text;
  v_msg_id uuid;
  v_preview text;
begin
  if v_uid is null then raise exception 'unauthorized' using errcode = '42501'; end if;
  if char_length(v_trimmed) not between 1 and 1000 then
    return jsonb_build_object('success', false, 'code', 'invalid_body');
  end if;
  if not exists (
    select 1 from public.friendships
    where user_low = least(v_uid, p_recipient_id) and user_high = greatest(v_uid, p_recipient_id)
  ) then
    return jsonb_build_object('success', false, 'code', 'not_friends');
  end if;

  insert into public.messages (sender_id, recipient_id, body)
  values (v_uid, p_recipient_id, v_trimmed)
  returning id into v_msg_id;

  select display_name into v_sender_name from public.profiles where id = v_uid;
  v_preview := case when char_length(v_trimmed) > 90 then left(v_trimmed, 87) || '…' else v_trimmed end;
  insert into public.notifications (recipient_id, kind, title, body, data)
  values (p_recipient_id, 'message', 'Nuevo mensaje privado', coalesce(v_sender_name, 'Investigador') || ': ' || v_preview, jsonb_build_object('user_id', v_uid, 'message_id', v_msg_id));

  return jsonb_build_object('success', true, 'message_id', v_msg_id);
end;
$$;
revoke all on function public.send_nexus_private_message(uuid, text) from public, anon;
grant execute on function public.send_nexus_private_message(uuid, text) to authenticated;

create or replace function public.mark_nexus_messages_read(p_other_user_id uuid)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'unauthorized' using errcode = '42501'; end if;
  update public.messages
  set read_at = now()
  where recipient_id = v_uid and sender_id = p_other_user_id and read_at is null;

  update public.notifications
  set is_read = true
  where recipient_id = v_uid and kind = 'message' and is_read = false
    and (data->>'user_id') = p_other_user_id::text;
end;
$$;
revoke all on function public.mark_nexus_messages_read(uuid) from public, anon;
grant execute on function public.mark_nexus_messages_read(uuid) to authenticated;
