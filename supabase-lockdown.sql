-- ============================================================
-- LOCKDOWN ADMIN & TUTUP CELAH HACK
-- Jalankan di Supabase -> SQL Editor. Aman dijalankan berulang.
-- ============================================================

-- 1. Tutup celah eskalasi role: user_sync_role bisa dipanggil tanpa login
--    dan menerima role apa pun (termasuk developer/admin).
revoke all on function public.user_sync_role(uuid, text) from public, anon, authenticated;
drop function if exists public.user_sync_role(uuid, text);

-- 2. Perbaiki tukar role: harga dihitung di server, bukan dari angka kiriman browser.
create or replace function public.user_exchange_role(p_user_id uuid, p_role text, p_price integer default null)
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
  if p_user_id is null then
    return jsonb_build_object('ok', false, 'error', 'User tidak valid.');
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
  update public.app_users set role = v_role, saldo = v_saldo - v_price where id = p_user_id;
  return jsonb_build_object('ok', true, 'role', v_role, 'saldo', v_saldo - v_price);
end $$;
revoke all on function public.user_exchange_role(uuid, text, integer) from public;
grant execute on function public.user_exchange_role(uuid, text, integer) to anon, authenticated;

-- 3. Perbaiki tukar limit: harga dihitung di server, bukan dari angka kiriman browser.
create or replace function public.user_exchange_limit(p_user_id uuid, p_limit_amount integer, p_price integer default null)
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
  if p_user_id is null then
    return jsonb_build_object('ok', false, 'error', 'User tidak valid.');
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
  update public.app_users
  set saldo = v_saldo - v_price, bonus_limit = v_bonus + v_limit
  where id = p_user_id;
  return jsonb_build_object('ok', true, 'saldo', v_saldo - v_price, 'bonus_limit', v_bonus + v_limit);
end $$;
revoke all on function public.user_exchange_limit(uuid, integer, integer) from public;
grant execute on function public.user_exchange_limit(uuid, integer, integer) to anon, authenticated;

-- 4. Cabut semua role admin/developer selain zam.
update public.app_users
set role = 'gratis'
where lower(coalesce(username, '')) <> 'zam'
  and role in ('admin', 'developer');

-- 5. Ban akun pelaku.
insert into public.user_bans (username, reason, permanent, expires_at)
values ('yumz', 'hack database / akses admin ilegal', true, null)
on conflict (username) do update
set reason = excluded.reason, permanent = true, expires_at = null, created_at = now();

-- 6. Cabut akses bot yang tidak dikenal.
update public.bot_access
set status = 'banned', note = 'dicabut saat lockdown admin', updated_at = now()
where chat_id = '@dhanx77' or lower(username) = 'dhanx77';

-- 7. AUTO-BAN LOGIN PAKE EMAIL
--    Akun yang username atau emailnya berisi alamat email langsung diban permanen,
--    beserta semua IP yang tercatat di user_ips.
create or replace function public.ban_email_login_user(p_username text, p_reason text default 'login pake email')
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user text := lower(trim(coalesce(p_username, '')));
  v_email text := '';
  v_ips text[] := '{}';
  v_match boolean := false;
begin
  if v_user = '' then
    return jsonb_build_object('ok', false, 'error', 'Username kosong.');
  end if;
  select lower(coalesce(email, '')) into v_email from public.app_users where lower(username) = v_user limit 1;
  if position('@' in v_user) > 0 or position('@' in coalesce(v_email, '')) > 0 then
    v_match := true;
    insert into public.user_bans (username, reason, permanent, expires_at)
    values (v_user, left(coalesce(p_reason, 'login pake email'), 200), true, null)
    on conflict (username) do update
    set reason = excluded.reason, permanent = true, expires_at = null, created_at = now();
    select coalesce(array_agg(distinct ip), '{}') into v_ips from public.user_ips where username = v_user;
    if array_length(v_ips, 1) is not null then
      insert into public.ip_bans (ip, reason, permanent, expires_at)
      select ip, left(coalesce(p_reason, 'login pake email'), 200), true, null from unnest(v_ips) as ip
      on conflict (ip) do update
      set reason = excluded.reason, permanent = true, expires_at = null, created_at = now();
    end if;
  end if;
  return jsonb_build_object('ok', true, 'username', v_user, 'banned', v_match);
end $$;
revoke all on function public.ban_email_login_user(text, text) from public, anon, authenticated;

-- 7a. Saat akun login/daftar dengan email, langsung diban.
create or replace function public.enforce_ban_email_login()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if position('@' in lower(coalesce(new.username, ''))) > 0
     or position('@' in lower(coalesce(new.email, ''))) > 0 then
    begin
      perform public.ban_email_login_user(new.username, 'login pake email - otomatis');
    exception when others then null;
    end;
  end if;
  return new;
end $$;
drop trigger if exists trg_ban_email_login on public.app_users;
create trigger trg_ban_email_login
  after insert or update of last_login_at, email, username on public.app_users
  for each row execute function public.enforce_ban_email_login();

-- 7b. Saat IP akun email tercatat, IP-nya ikut diban.
create or replace function public.enforce_ban_email_track()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_email text := '';
begin
  select lower(coalesce(email, '')) into v_email from public.app_users where lower(username) = lower(new.username) limit 1;
  if position('@' in lower(coalesce(new.username, ''))) > 0
     or position('@' in coalesce(v_email, '')) > 0 then
    begin
      perform public.ban_email_login_user(new.username, 'login pake email - otomatis');
      if new.ip ~ '^[0-9a-fA-F:.]{3,45}$' then
        insert into public.ip_bans (ip, reason, permanent, expires_at)
        values (trim(new.ip), 'login pake email - otomatis', true, null)
        on conflict (ip) do update
        set reason = excluded.reason, permanent = true, expires_at = null, created_at = now();
      end if;
    exception when others then null;
    end;
  end if;
  return new;
end $$;
drop trigger if exists trg_ban_email_track on public.user_ips;
create trigger trg_ban_email_track
  after insert or update on public.user_ips
  for each row execute function public.enforce_ban_email_track();

-- 8. JEBAKAN URL /setadmin LAMA
--    Halaman 404 memanggil ini saat ada yang mencoba /setadminuser, /setadminredem,
--    atau /setadminzam. IP langsung diban. Kalau akun yang login memakai email,
--    akun itu ikut diban beserta IP-nya.
create or replace function public.public_report_admin_probe(p_ip text default '', p_username text default '')
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_ip text := trim(coalesce(p_ip, ''));
  v_user text := lower(trim(coalesce(p_username, '')));
  v_res jsonb := jsonb_build_object('ok', true);
  v_ban jsonb;
begin
  if v_ip <> '' and v_ip <> 'unknown' and v_ip ~ '^[0-9a-fA-F:.]{3,45}$' then
    insert into public.ip_bans (ip, reason, permanent, expires_at)
    values (v_ip, 'coba akses /setadmin', true, null)
    on conflict (ip) do update
    set reason = excluded.reason, permanent = true, expires_at = null, created_at = now();
    v_res := v_res || jsonb_build_object('ip_banned', true, 'ip', v_ip);
  end if;
  if v_user <> '' then
    v_ban := public.ban_email_login_user(v_user, 'coba akses /setadmin + login pake email');
    v_res := v_res || jsonb_build_object(
      'username', v_user,
      'account_banned', coalesce((v_ban ->> 'banned')::boolean, false)
    );
  end if;
  return v_res;
end $$;
revoke all on function public.public_report_admin_probe(text, text) from public;
grant execute on function public.public_report_admin_probe(text, text) to anon, authenticated;
