-- NEXUS Science Hub: migración incremental para bases ya creadas con 001–003.
-- Aplica estos dos cambios sin necesidad de volver a ejecutar 003 completo:
--   1. Compra de artículos no regateables (acepta oferta nula o precio base).
--   2. Publicación Realtime de mensajes, chat global, amigos y comunidad.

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
  elsif not v_item.haggle and p_offer_price = v_item.base_price then
    -- Los artículos no regateables solo pueden comprarse a su precio base.
    -- Aceptar aquí el precio exacto evita romper clientes antiguos que lo enviaban.
    v_price := v_item.base_price;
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

-- Realtime: las políticas RLS de lectura existentes se aplican también a Realtime.
do $$
declare
  v_table text;
  v_tables text[] := array[
    'messages', 'global_chat', 'notifications', 'friend_requests', 'friendships',
    'community_quizzes', 'quiz_comments', 'quiz_votes'
  ];
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    begin
      create publication supabase_realtime;
    exception when others then
      null;
    end;
  end if;
  foreach v_table in array v_tables loop
    begin
      execute format('alter publication supabase_realtime add table public.%I', v_table);
    exception when others then
      null; -- ya publicada, publicación FOR ALL TABLES o sin permisos
    end;
  end loop;
  -- Necesario para que DELETE/UPDATE incluyan la fila completa en Realtime.
  begin
    alter table public.messages replica identity full;
    alter table public.friend_requests replica identity full;
    alter table public.friendships replica identity full;
  exception when others then
    null;
  end;
end $$;
