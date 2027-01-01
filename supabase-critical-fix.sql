-- ============================================================
-- CRITICAL SECURITY FIX — PoC bypasszam.web.id (31 Des 2026)
-- Jalankan di Supabase -> SQL Editor, SETELAH supabase-lockdown.sql.
-- Aman dijalankan berulang.
--
-- Isi:
--  1. Hapus user_sync_role (eskalasi role tanpa login).
--  2. public_get_config tidak lagi membocorkan api_key.
--  3. Sesi login (token) untuk semua RPC user: user_get_wallet,
--     user_get_by_id, user_update_profile, user_redeem_code,
--     user_buy_item, user_equip_item, user_consume_bonus_limit,
--     user_exchange_role, user_exchange_limit, chat_send_message,
--     chat_delete_message.
-- ============================================================

-- 1. HAPUS user_sync_role -------------------------------------------------
do $$
declare r record;
begin
  for r in
    select p.oid::regprocedure as sig
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'user_sync_role'
  loop
    execute format('revoke all on function %s from public, anon, authenticated', r.sig);
    execute format('drop function %s', r.sig);
  end loop;
end $$;

-- 2. public_get_config TANPA api_key -------------------------------------
create or replace function public.public_get_config()
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_proxy text := '';
  v_scale integer := 100;
begin
  select coalesce(proxy_url, ''), greatest(60, least(160, coalesce(avatar_border_scale, 100)))
    into v_proxy, v_scale
  from public.app_config where id = 'global' limit 1;
  return jsonb_build_object(
    'ok', true,
    'proxy_url', coalesce(v_proxy, ''),
    'avatar_border_scale', coalesce(v_scale, 100)
  );
end $$;
revoke all on function public.public_get_config() from public;
grant execute on function public.public_get_config() to anon, authenticated;

-- 3. SESI LOGIN (TOKEN) ---------------------------------------------------
create extension if not exists pgcrypto;

alter table public.app_users add column if not exists session_token_hash text;
alter table public.app_users add column if not exists session_token_expires_at timestamptz;

create or replace function public.issue_session_token(p_user_id uuid)
returns text
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_token text;
begin
  v_token := 'tok_' || encode(gen_random_bytes(32), 'hex');
  update public.app_users
  set session_token_hash = encode(digest(v_token, 'sha256'), 'hex'),
      session_token_expires_at = now() + interval '30 days'
  where id = p_user_id;
  return v_token;
end $$;
revoke all on function public.issue_session_token(uuid) from public, anon, authenticated;

create or replace function public.session_token_ok(p_user_id uuid, p_token text)
returns boolean
language sql
security definer
set search_path = public, extensions
as $$
  select exists (
    select 1
    from public.app_users
    where id = p_user_id
      and session_token_hash is not null
      and session_token_hash = encode(digest(coalesce(p_token, ''), 'sha256'), 'hex')
      and (session_token_expires_at is null or session_token_expires_at > now())
  );
$$;
revoke all on function public.session_token_ok(uuid, text) from public, anon, authenticated;

-- 4. SIMPAN FUNGSI LAMA SEBAGAI _v1_* (tidak bisa dipanggil publik) ------
do $$
declare
  r record;
  v_old text;
begin
  for r in
    select p.oid::regprocedure as sig, p.proname
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname in (
        'user_login', 'user_register', 'user_get_by_id', 'user_update_profile',
        'user_get_wallet', 'user_buy_item', 'user_equip_item',
        'user_consume_bonus_limit', 'user_redeem_code',
        'chat_send_message', 'chat_delete_message',
        'user_exchange_limit', 'user_exchange_role'
      )
  loop
    v_old := '_v1_' || r.proname;
    if not exists (
      select 1
      from pg_proc p2
      join pg_namespace n2 on n2.oid = p2.pronamespace
      where n2.nspname = 'public' and p2.proname = v_old
    ) then
      execute format('alter function %s rename to %I', r.sig, v_old);
    end if;
  end loop;
end $$;

-- Buang overload lama tukar role/limit kalau masih ada versi 3 argumen.
do $$
declare r record;
begin
  for r in
    select p.oid::regprocedure as sig
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname in ('user_exchange_limit', 'user_exchange_role')
      and p.pronargs <> 4
  loop
    execute format('drop function %s', r.sig);
  end loop;
end $$;

-- 5. WRAPPER BARU (WAJIB TOKEN SESI) -------------------------------------

-- LOGIN: buat token sesi baru setelah password benar.
create or replace function public.user_login(p_username text, p_password text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_res jsonb;
  v_uid uuid;
  v_token text;
begin
  v_res := public._v1_user_login(p_username => p_username, p_password => p_password);
  if v_res is not null and coalesce((v_res ->> 'ok')::boolean, false) then
    begin
      v_uid := nullif(v_res -> 'user' ->> 'id', '')::uuid;
    exception when others then
      v_uid := null;
    end;
    if v_uid is not null then
      v_token := public.issue_session_token(v_uid);
      v_res := jsonb_set(
        v_res, '{user}',
        coalesce(v_res -> 'user', '{}'::jsonb) || jsonb_build_object('token', v_token),
        true
      );
    end if;
  end if;
  return v_res;
end $$;
revoke all on function public.user_login(text, text) from public;
grant execute on function public.user_login(text, text) to anon, authenticated;

-- REGISTER: role selalu gratis + token sesi.
create or replace function public.user_register(
  p_username text,
  p_display_name text,
  p_email text,
  p_password text,
  p_role text default 'gratis'
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_res jsonb;
  v_uid uuid;
  v_token text;
begin
  v_res := public._v1_user_register(
    p_username => p_username,
    p_display_name => p_display_name,
    p_email => p_email,
    p_password => p_password,
    p_role => 'gratis'
  );
  if v_res is not null and coalesce((v_res ->> 'ok')::boolean, false) then
    begin
      v_uid := nullif(v_res -> 'user' ->> 'id', '')::uuid;
    exception when others then
      v_uid := null;
    end;
    if v_uid is not null then
      v_token := public.issue_session_token(v_uid);
      v_res := jsonb_set(
        v_res, '{user}',
        coalesce(v_res -> 'user', '{}'::jsonb) || jsonb_build_object('token', v_token),
        true
      );
    end if;
  end if;
  return v_res;
end $$;
revoke all on function public.user_register(text, text, text, text, text) from public;
grant execute on function public.user_register(text, text, text, text, text) to anon, authenticated;

-- GET BY ID
create or replace function public.user_get_by_id(p_user_id uuid, p_token text default null)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_res jsonb;
begin
  if not public.session_token_ok(p_user_id, p_token) then
    return jsonb_build_object('ok', false, 'error', 'Sesi tidak valid. Silakan login ulang.');
  end if;
  v_res := public._v1_user_get_by_id(p_user_id => p_user_id);
  if v_res is not null and (v_res -> 'user') is not null then
    v_res := jsonb_set(v_res, '{user}', (v_res -> 'user') || jsonb_build_object('token', p_token), true);
  end if;
  return v_res;
end $$;
revoke all on function public.user_get_by_id(uuid, text) from public;
grant execute on function public.user_get_by_id(uuid, text) to anon, authenticated;

-- UPDATE PROFILE
create or replace function public.user_update_profile(
  p_user_id uuid,
  p_avatar_id text default null,
  p_avatar_url text default null,
  p_token text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  if not public.session_token_ok(p_user_id, p_token) then
    return jsonb_build_object('ok', false, 'error', 'Sesi tidak valid. Silakan login ulang.');
  end if;
  return public._v1_user_update_profile(
    p_user_id => p_user_id,
    p_avatar_id => p_avatar_id,
    p_avatar_url => p_avatar_url
  );
end $$;
revoke all on function public.user_update_profile(uuid, text, text, text) from public;
grant execute on function public.user_update_profile(uuid, text, text, text) to anon, authenticated;

-- GET WALLET
create or replace function public.user_get_wallet(p_user_id uuid, p_token text default null)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  if not public.session_token_ok(p_user_id, p_token) then
    return jsonb_build_object('ok', false, 'error', 'Sesi tidak valid. Silakan login ulang.');
  end if;
  return public._v1_user_get_wallet(p_user_id => p_user_id);
end $$;
revoke all on function public.user_get_wallet(uuid, text) from public;
grant execute on function public.user_get_wallet(uuid, text) to anon, authenticated;

-- BUY ITEM
create or replace function public.user_buy_item(p_user_id uuid, p_item_id uuid, p_token text default null)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  if not public.session_token_ok(p_user_id, p_token) then
    return jsonb_build_object('ok', false, 'error', 'Sesi tidak valid. Silakan login ulang.');
  end if;
  return public._v1_user_buy_item(p_user_id => p_user_id, p_item_id => p_item_id);
end $$;
revoke all on function public.user_buy_item(uuid, uuid, text) from public;
grant execute on function public.user_buy_item(uuid, uuid, text) to anon, authenticated;

-- EQUIP ITEM
create or replace function public.user_equip_item(
  p_user_id uuid,
  p_category text,
  p_item_id text default '',
  p_token text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  if not public.session_token_ok(p_user_id, p_token) then
    return jsonb_build_object('ok', false, 'error', 'Sesi tidak valid. Silakan login ulang.');
  end if;
  return public._v1_user_equip_item(
    p_user_id => p_user_id,
    p_category => p_category,
    p_item_id => p_item_id
  );
end $$;
revoke all on function public.user_equip_item(uuid, text, text, text) from public;
grant execute on function public.user_equip_item(uuid, text, text, text) to anon, authenticated;

-- CONSUME BONUS LIMIT
create or replace function public.user_consume_bonus_limit(p_user_id uuid, p_token text default null)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  if not public.session_token_ok(p_user_id, p_token) then
    return jsonb_build_object('ok', false, 'error', 'Sesi tidak valid. Silakan login ulang.');
  end if;
  return public._v1_user_consume_bonus_limit(p_user_id => p_user_id);
end $$;
revoke all on function public.user_consume_bonus_limit(uuid, text) from public;
grant execute on function public.user_consume_bonus_limit(uuid, text) to anon, authenticated;

-- REDEEM CODE
create or replace function public.user_redeem_code(
  p_code text,
  p_user_id uuid default null,
  p_token text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  if p_user_id is not null then
    if not public.session_token_ok(p_user_id, p_token) then
      return jsonb_build_object('ok', false, 'message', 'Sesi tidak valid. Silakan login ulang.', 'error', 'Sesi tidak valid. Silakan login ulang.');
    end if;
  end if;
  return public._v1_user_redeem_code(p_code => p_code, p_user_id => p_user_id);
end $$;
revoke all on function public.user_redeem_code(text, uuid, text) from public;
grant execute on function public.user_redeem_code(text, uuid, text) to anon, authenticated;

-- CHAT SEND (username & role diambil dari database, bukan kiriman browser)
create or replace function public.chat_send_message(
  p_user_id uuid,
  p_username text,
  p_role text,
  p_avatar_url text,
  p_message text,
  p_image_url text,
  p_audio_url text,
  p_reply_to_id uuid,
  p_reply_sender text,
  p_reply_snippet text,
  p_border_code text,
  p_bubble_code text,
  p_badge_text text,
  p_token text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_uname text;
  v_role text;
begin
  if not public.session_token_ok(p_user_id, p_token) then
    return jsonb_build_object('ok', false, 'error', 'Sesi tidak valid. Silakan login ulang.');
  end if;
  select coalesce(username, p_username), coalesce(role, 'gratis')
    into v_uname, v_role
  from public.app_users where id = p_user_id;
  if v_uname is null then
    return jsonb_build_object('ok', false, 'error', 'Sesi tidak valid. Silakan login ulang.');
  end if;
  return public._v1_chat_send_message(
    p_user_id => p_user_id,
    p_username => v_uname,
    p_role => v_role,
    p_avatar_url => p_avatar_url,
    p_message => p_message,
    p_image_url => p_image_url,
    p_audio_url => p_audio_url,
    p_reply_to_id => p_reply_to_id,
    p_reply_sender => p_reply_sender,
    p_reply_snippet => p_reply_snippet,
    p_border_code => p_border_code,
    p_bubble_code => p_bubble_code,
    p_badge_text => p_badge_text
  );
end $$;
revoke all on function public.chat_send_message(uuid, text, text, text, text, text, text, uuid, text, text, text, text, text, text) from public;
grant execute on function public.chat_send_message(uuid, text, text, text, text, text, text, uuid, text, text, text, text, text, text) to anon, authenticated;

-- CHAT DELETE (hak admin dari database)
create or replace function public.chat_delete_message(
  p_id text,
  p_user_id text default '',
  p_is_admin boolean default false,
  p_token text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_uid uuid;
  v_admin boolean := false;
begin
  if coalesce(trim(p_user_id), '') <> '' then
    begin
      v_uid := p_user_id::uuid;
    exception when others then
      return jsonb_build_object('ok', false);
    end;
    if not public.session_token_ok(v_uid, p_token) then
      return jsonb_build_object('ok', false);
    end if;
    select lower(coalesce(role, '')) in ('admin', 'developer') into v_admin
    from public.app_users where id = v_uid;
    v_admin := coalesce(v_admin, false);
  end if;
  return public._v1_chat_delete_message(
    p_id => p_id,
    p_user_id => p_user_id,
    p_is_admin => v_admin
  );
end $$;
revoke all on function public.chat_delete_message(text, text, boolean, text) from public;
grant execute on function public.chat_delete_message(text, text, boolean, text) to anon, authenticated;

-- EXCHANGE LIMIT (harga server-side + token sesi)
create or replace function public.user_exchange_limit(
  p_user_id uuid,
  p_limit_amount integer,
  p_price integer default null,
  p_token text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_limit integer := coalesce(p_limit_amount, 0);
  v_price integer;
  v_saldo integer := 0;
  v_bonus integer := 0;
  v_prices jsonb := '{"10":2000,"25":4500,"50":8000,"100":15000}'::jsonb;
begin
  if p_user_id is null or not public.session_token_ok(p_user_id, p_token) then
    return jsonb_build_object('ok', false, 'error', 'Sesi tidak valid. Silakan login ulang.');
  end if;
  if not (v_prices ? v_limit::text) then
    return jsonb_build_object('ok', false, 'error', 'Paket limit tidak valid.');
  end if;
  v_price := (v_prices ->> v_limit::text)::integer;
  select coalesce(saldo, 0), coalesce(bonus_limit, 0) into v_saldo, v_bonus
  from public.app_users where id = p_user_id for update;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'User tidak ditemukan.');
  end if;
  if v_saldo < v_price then
    return jsonb_build_object('ok', false, 'error', 'Saldo tidak cukup.');
  end if;
  perform set_config('app.saldo_source', 'tukar limit', true);
  perform set_config('app.saldo_detail', 'Tambah bonus limit +' || v_limit::text || ' seharga Rp ' || v_price::text, true);
  update public.app_users
  set saldo = v_saldo - v_price, bonus_limit = v_bonus + v_limit
  where id = p_user_id;
  return jsonb_build_object('ok', true, 'saldo', v_saldo - v_price, 'bonus_limit', v_bonus + v_limit);
end $$;
revoke all on function public.user_exchange_limit(uuid, integer, integer, text) from public;
grant execute on function public.user_exchange_limit(uuid, integer, integer, text) to anon, authenticated;

-- EXCHANGE ROLE (harga server-side + token sesi)
create or replace function public.user_exchange_role(
  p_user_id uuid,
  p_role text,
  p_price integer default null,
  p_token text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_role text := lower(trim(coalesce(p_role, '')));
  v_price integer;
  v_saldo integer := 0;
  v_cur_role text := '';
  v_prices jsonb := '{"premium":15000,"premium_trial":30000,"vip":45000,"legend":75000,"mythic":110000,"admin":250000}'::jsonb;
begin
  if p_user_id is null or not public.session_token_ok(p_user_id, p_token) then
    return jsonb_build_object('ok', false, 'error', 'Sesi tidak valid. Silakan login ulang.');
  end if;
  if not (v_prices ? v_role) then
    return jsonb_build_object('ok', false, 'error', 'Role tidak valid.');
  end if;
  v_price := (v_prices ->> v_role)::integer;
  select coalesce(saldo, 0), coalesce(role, '') into v_saldo, v_cur_role
  from public.app_users where id = p_user_id for update;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'User tidak ditemukan.');
  end if;
  if lower(v_cur_role) = 'developer' then
    return jsonb_build_object('ok', false, 'error', 'Role developer tidak bisa ditukar.');
  end if;
  if v_saldo < v_price then
    return jsonb_build_object('ok', false, 'error', 'Saldo tidak cukup.');
  end if;
  perform set_config('app.saldo_source', 'tukar role', true);
  perform set_config('app.saldo_detail', 'Beli role ' || v_role || ' seharga Rp ' || v_price::text, true);
  update public.app_users set role = v_role, saldo = v_saldo - v_price where id = p_user_id;
  return jsonb_build_object('ok', true, 'role', v_role, 'saldo', v_saldo - v_price);
end $$;
revoke all on function public.user_exchange_role(uuid, text, integer, text) from public;
grant execute on function public.user_exchange_role(uuid, text, integer, text) to anon, authenticated;

-- 6. CABUT AKSES PUBLIK KE FUNGSI LAMA & HELPER -------------------------
do $$
declare r record;
begin
  for r in
    select p.oid::regprocedure as sig
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and (
        p.proname like '\_v1\_%'
        or p.proname in ('issue_session_token', 'session_token_ok')
      )
  loop
    execute format('revoke all on function %s from public, anon, authenticated', r.sig);
  end loop;
end $$;

notify pgrst, 'reload schema';

-- ============================================================
-- SELESAI. Uji dari browser: login ulang, buka toko/saldo/chat.
-- RPC user tanpa p_token yang benar harus menjawab "Sesi tidak valid".
-- ============================================================
