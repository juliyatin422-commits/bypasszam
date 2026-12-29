-- Jalankan sekali di Supabase Dashboard -> SQL Editor.
-- Isi: kunci app_config, RPC admin config, tabel ban IP + RPC ban/bot.

-- ============================================================
-- 1. KUNCI app_config DARI AKSES PUBLIK (anon)
-- ============================================================
do $$
declare p record;
begin
  for p in select policyname from pg_policies where schemaname = 'public' and tablename = 'app_config' loop
    execute format('drop policy if exists %I on public.app_config', p.policyname);
  end loop;
end $$;

alter table public.app_config enable row level security;
revoke all on table public.app_config from anon, authenticated, public;

-- ============================================================
-- 2. RPC KONFIGURASI (wajib password admin website)
-- ============================================================
create or replace function public.admin_get_config(p_password text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_key text := '';
  v_proxy text := '';
begin
  if not coalesce(public.verify_redem_admin(p_password), false) then
    raise exception 'unauthorized';
  end if;
  select coalesce(api_key, ''), coalesce(proxy_url, '')
    into v_key, v_proxy
    from public.app_config
   where id = 'global'
   limit 1;
  return jsonb_build_object('ok', true, 'api_key', v_key, 'proxy_url', v_proxy);
end $$;

create or replace function public.admin_set_config(p_password text, p_api_key text default null, p_proxy_url text default null)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_key text := '';
  v_proxy text := '';
begin
  if not coalesce(public.verify_redem_admin(p_password), false) then
    raise exception 'unauthorized';
  end if;
  select coalesce(api_key, ''), coalesce(proxy_url, '')
    into v_key, v_proxy
    from public.app_config
   where id = 'global'
   limit 1;
  insert into public.app_config (id, api_key, proxy_url, updated_at)
  values ('global', coalesce(p_api_key, v_key), coalesce(p_proxy_url, v_proxy), now())
  on conflict (id) do update
    set api_key = excluded.api_key,
        proxy_url = excluded.proxy_url,
        updated_at = now();
  return jsonb_build_object('ok', true);
end $$;

revoke all on function public.admin_get_config(text) from public;
revoke all on function public.admin_set_config(text, text, text) from public;
grant execute on function public.admin_get_config(text) to anon, authenticated;
grant execute on function public.admin_set_config(text, text, text) to anon, authenticated;

-- ============================================================
-- 3. TABEL BAN IP
-- ============================================================
create table if not exists public.ip_bans (
  ip text primary key,
  reason text not null default 'bot',
  permanent boolean not null default true,
  expires_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.ip_bans enable row level security;
revoke all on table public.ip_bans from anon, authenticated, public;

-- ============================================================
-- 4. RPC PUBLIK (dipakai guard.js)
-- ============================================================
create or replace function public.public_check_ban(p_ip text)
returns jsonb
language sql
security definer
set search_path = public
as $$
  select coalesce(
    (select jsonb_build_object(
              'banned', true,
              'permanent', permanent,
              'expires_at', expires_at,
              'reason', reason
            )
       from public.ip_bans
      where ip = trim(coalesce(p_ip, ''))
        and (permanent or expires_at is null or expires_at > now())
      limit 1),
    jsonb_build_object('banned', false)
  );
$$;

create or replace function public.public_report_bot(p_ip text, p_reason text default 'bot')
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_ip text := trim(coalesce(p_ip, ''));
begin
  if v_ip = '' or v_ip = 'unknown' then
    return jsonb_build_object('ok', false);
  end if;
  if v_ip !~ '^[0-9a-fA-F:.]{3,45}$' then
    return jsonb_build_object('ok', false);
  end if;
  insert into public.ip_bans (ip, reason, permanent, expires_at)
  values (v_ip, left(coalesce(p_reason, 'bot'), 200), true, null)
  on conflict (ip) do update
    set reason = excluded.reason,
        permanent = true,
        expires_at = null,
        created_at = now();
  return jsonb_build_object('ok', true);
end $$;

revoke all on function public.public_check_ban(text) from public;
revoke all on function public.public_report_bot(text, text) from public;
grant execute on function public.public_check_ban(text) to anon, authenticated;
grant execute on function public.public_report_bot(text, text) to anon, authenticated;

-- ============================================================
-- 5. RPC ADMIN BAN (dipakai /setadminuser di website)
-- ============================================================
create or replace function public.admin_list_bans(p_password text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_out jsonb;
begin
  if not coalesce(public.verify_redem_admin(p_password), false) then
    raise exception 'unauthorized';
  end if;
  select coalesce(jsonb_agg(jsonb_build_object(
           'ip', ip,
           'reason', reason,
           'permanent', permanent,
           'expires_at', expires_at,
           'created_at', created_at,
           'active', (permanent or expires_at is null or expires_at > now())
         ) order by created_at desc), '[]'::jsonb)
    into v_out
    from public.ip_bans;
  return v_out;
end $$;

create or replace function public.admin_ban_ip(p_password text, p_ip text, p_reason text default 'manual', p_duration_minutes integer default 0)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_ip text := trim(coalesce(p_ip, ''));
  v_minutes integer := coalesce(p_duration_minutes, 0);
begin
  if not coalesce(public.verify_redem_admin(p_password), false) then
    raise exception 'unauthorized';
  end if;
  if v_ip !~ '^[0-9a-fA-F:.]{3,45}$' then
    return jsonb_build_object('ok', false, 'error', 'Format IP tidak valid.');
  end if;
  if v_minutes <= 0 then
    insert into public.ip_bans (ip, reason, permanent, expires_at)
    values (v_ip, left(coalesce(p_reason, 'manual'), 200), true, null)
    on conflict (ip) do update
      set reason = excluded.reason,
          permanent = true,
          expires_at = null,
          created_at = now();
  else
    insert into public.ip_bans (ip, reason, permanent, expires_at)
    values (v_ip, left(coalesce(p_reason, 'manual'), 200), false, now() + make_interval(mins => v_minutes))
    on conflict (ip) do update
      set reason = excluded.reason,
          permanent = false,
          expires_at = excluded.expires_at,
          created_at = now();
  end if;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.admin_unban_ip(p_password text, p_ip text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  if not coalesce(public.verify_redem_admin(p_password), false) then
    raise exception 'unauthorized';
  end if;
  delete from public.ip_bans where ip = trim(coalesce(p_ip, ''));
  return jsonb_build_object('ok', true);
end $$;

revoke all on function public.admin_list_bans(text) from public;
revoke all on function public.admin_ban_ip(text, text, text, integer) from public;
revoke all on function public.admin_unban_ip(text, text) from public;
grant execute on function public.admin_list_bans(text) to anon, authenticated;
grant execute on function public.admin_ban_ip(text, text, text, integer) to anon, authenticated;
grant execute on function public.admin_unban_ip(text, text) to anon, authenticated;

-- ============================================================
-- 7. BAN BERDASARKAN USERNAME (catat IP user + ban/unban by username)
-- ============================================================
create table if not exists public.user_ips (
  username text not null,
  ip text not null,
  updated_at timestamptz not null default now(),
  primary key (username, ip)
);

alter table public.user_ips enable row level security;
revoke all on table public.user_ips from anon, authenticated, public;

create or replace function public.public_track_user(p_username text, p_ip text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_u text := lower(trim(coalesce(p_username, '')));
  v_ip text := trim(coalesce(p_ip, ''));
begin
  if v_u = '' or length(v_u) > 64 then return jsonb_build_object('ok', false); end if;
  if v_ip !~ '^[0-9a-fA-F:.]{3,45}$' then return jsonb_build_object('ok', false); end if;
  insert into public.user_ips (username, ip, updated_at)
  values (v_u, v_ip, now())
  on conflict (username, ip) do update set updated_at = now();
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.admin_ban_user(p_password text, p_username text, p_reason text default 'manual', p_duration_minutes integer default 0)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_user text := lower(trim(coalesce(p_username, '')));
  v_minutes integer := coalesce(p_duration_minutes, 0);
  v_ips text[];
begin
  if not coalesce(public.verify_redem_admin(p_password), false) then
    raise exception 'unauthorized';
  end if;
  if v_user = '' then
    return jsonb_build_object('ok', false, 'error', 'Username kosong.');
  end if;
  select coalesce(array_agg(distinct ip), '{}')
    into v_ips
    from public.user_ips
   where username = v_user;
  if v_ips is null or array_length(v_ips, 1) is null then
    return jsonb_build_object('ok', false, 'error', 'IP untuk username ini belum tercatat. Minta user buka website dulu.');
  end if;
  if v_minutes <= 0 then
    insert into public.ip_bans (ip, reason, permanent, expires_at)
    select ip, left(coalesce(p_reason, 'manual'), 200), true, null from unnest(v_ips) as ip
    on conflict (ip) do update
      set reason = excluded.reason,
          permanent = true,
          expires_at = null,
          created_at = now();
  else
    insert into public.ip_bans (ip, reason, permanent, expires_at)
    select ip, left(coalesce(p_reason, 'manual'), 200), false, now() + make_interval(mins => v_minutes) from unnest(v_ips) as ip
    on conflict (ip) do update
      set reason = excluded.reason,
          permanent = false,
          expires_at = excluded.expires_at,
          created_at = now();
  end if;
  return jsonb_build_object('ok', true, 'username', v_user, 'ips', to_jsonb(v_ips), 'permanent', v_minutes <= 0);
end $$;

create or replace function public.admin_unban_user(p_password text, p_username text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_user text := lower(trim(coalesce(p_username, '')));
  v_ips text[];
begin
  if not coalesce(public.verify_redem_admin(p_password), false) then
    raise exception 'unauthorized';
  end if;
  select coalesce(array_agg(distinct ip), '{}')
    into v_ips
    from public.user_ips
   where username = v_user;
  if v_ips is null or array_length(v_ips, 1) is null then
    return jsonb_build_object('ok', false, 'error', 'Username tidak ditemukan.');
  end if;
  delete from public.ip_bans where ip = any(v_ips);
  return jsonb_build_object('ok', true, 'username', v_user, 'ips', to_jsonb(v_ips));
end $$;

create table if not exists public.tg_ips (
  chat_id text not null,
  ip text not null,
  updated_at timestamptz not null default now(),
  primary key (chat_id, ip)
);

alter table public.tg_ips enable row level security;
revoke all on table public.tg_ips from anon, authenticated, public;

-- Dicatat otomatis oleh guard.js saat admin membuka website dari link di bot (?tg=<chat id>).
create or replace function public.public_track_tg(p_chat_id text, p_ip text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_c text := trim(coalesce(p_chat_id, ''));
  v_ip text := trim(coalesce(p_ip, ''));
begin
  if v_c !~ '^[0-9-]{3,30}$' then return jsonb_build_object('ok', false); end if;
  if v_ip !~ '^[0-9a-fA-F:.]{3,45}$' then return jsonb_build_object('ok', false); end if;
  insert into public.tg_ips (chat_id, ip, updated_at)
  values (v_c, v_ip, now())
  on conflict (chat_id, ip) do update set updated_at = now();
  return jsonb_build_object('ok', true);
end $$;

-- Ban pengirim perintah (dipakai untuk /ban zam).
create or replace function public.admin_ban_tg(p_password text, p_chat_id text, p_reason text default 'manual', p_duration_minutes integer default 0)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_c text := trim(coalesce(p_chat_id, ''));
  v_minutes integer := coalesce(p_duration_minutes, 0);
  v_ips text[];
  v_recent timestamptz;
begin
  if not coalesce(public.verify_redem_admin(p_password), false) then
    raise exception 'unauthorized';
  end if;
  select array_agg(ip), max(updated_at)
    into v_ips, v_recent
    from public.tg_ips
   where chat_id = v_c;
  if v_ips is null or array_length(v_ips, 1) is null then
    return jsonb_build_object('ok', false, 'error', 'IP kamu belum tercatat. Buka bypasszam.web.id lewat tombol website di menu bot dulu, lalu coba lagi.');
  end if;
  if v_minutes <= 0 then
    insert into public.ip_bans (ip, reason, permanent, expires_at)
    select ip, left(coalesce(p_reason, 'manual'), 200), true, null from unnest(v_ips) as ip
    on conflict (ip) do update
      set reason = excluded.reason,
          permanent = true,
          expires_at = null,
          created_at = now();
  else
    insert into public.ip_bans (ip, reason, permanent, expires_at)
    select ip, left(coalesce(p_reason, 'manual'), 200), false, now() + make_interval(mins => v_minutes) from unnest(v_ips) as ip
    on conflict (ip) do update
      set reason = excluded.reason,
          permanent = false,
          expires_at = excluded.expires_at,
          created_at = now();
  end if;
  return jsonb_build_object('ok', true, 'chat_id', v_c, 'ips', to_jsonb(v_ips), 'permanent', v_minutes <= 0);
end $$;

revoke all on function public.public_track_user(text, text) from public;
revoke all on function public.admin_ban_user(text, text, text, integer) from public;
revoke all on function public.admin_unban_user(text, text) from public;
grant execute on function public.public_track_user(text, text) to anon, authenticated;
grant execute on function public.admin_ban_user(text, text, text, integer) to anon, authenticated;
grant execute on function public.admin_unban_user(text, text) to anon, authenticated;
revoke all on function public.public_track_tg(text, text) from public;
revoke all on function public.admin_ban_tg(text, text, text, integer) from public;
grant execute on function public.public_track_tg(text, text) to anon, authenticated;
grant execute on function public.admin_ban_tg(text, text, text, integer) to anon, authenticated;

-- ============================================================
-- 6. KOSONGKAN SEMUA BAN (unban semua user)
-- ============================================================
-- Baris ini mengosongkan tabel ip_bans setiap kali file ini dijalankan.
delete from public.ip_bans;
