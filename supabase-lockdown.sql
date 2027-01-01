-- ============================================================
-- LOCKDOWN ADMIN & TUTUP CELAH HACK
-- Jalankan di Supabase -> SQL Editor. Aman dijalankan berulang.
-- PENTING: jalankan file ini DULU, lalu jalankan supabase-critical-fix.sql.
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
  perform set_config('app.saldo_source', 'tukar role', true);
  perform set_config('app.saldo_detail', 'Beli role ' || v_role || ' seharga Rp ' || v_price::text, true);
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
  perform set_config('app.saldo_source', 'tukar limit', true);
  perform set_config('app.saldo_detail', 'Tambah bonus limit +' || v_limit::text || ' seharga Rp ' || v_price::text, true);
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

-- 9. RIWAYAT SALDO (lihat saldo user dan bagaimana mereka mendapatkannya)
--    Setiap perubahan saldo di app_users dicatat ke saldo_history.
create table if not exists public.saldo_history (
  id bigserial primary key,
  user_id uuid not null,
  username text not null default '',
  delta integer not null,
  saldo_before integer not null default 0,
  saldo_after integer not null default 0,
  source text not null default 'lainnya',
  detail text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists idx_saldo_history_user on public.saldo_history (user_id, created_at desc);
alter table public.saldo_history enable row level security;
revoke all on table public.saldo_history from anon, authenticated, public;

-- Catat saldo yang sudah ada sebelum riwayat aktif (hanya sekali per user).
insert into public.saldo_history (user_id, username, delta, saldo_before, saldo_after, source, detail)
select u.id, u.username, coalesce(u.saldo, 0), 0, coalesce(u.saldo, 0), 'saldo awal', 'Saldo sebelum riwayat aktif'
from public.app_users u
where coalesce(u.saldo, 0) <> 0
  and not exists (select 1 from public.saldo_history h where h.user_id = u.id);

create or replace function public.log_saldo_history()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_source text := nullif(current_setting('app.saldo_source', true), '');
  v_detail text := coalesce(nullif(current_setting('app.saldo_detail', true), ''), '');
  v_delta integer := coalesce(new.saldo, 0) - coalesce(old.saldo, 0);
  v_role_changed boolean := lower(coalesce(old.role, '')) <> lower(coalesce(new.role, ''));
  v_bonus_delta integer := coalesce(new.bonus_limit, 0) - coalesce(old.bonus_limit, 0);
begin
  if v_delta = 0 then
    return new;
  end if;
  if v_source is null then
    if v_role_changed and v_bonus_delta = 0 and v_delta < 0 then
      v_source := 'tukar role';
      v_detail := coalesce(nullif(v_detail, ''), 'Role ' || coalesce(old.role, '-') || ' -> ' || coalesce(new.role, '-'));
    elsif v_bonus_delta > 0 and not v_role_changed and v_delta < 0 then
      v_source := 'tukar limit';
      v_detail := coalesce(nullif(v_detail, ''), 'Bonus limit +' || v_bonus_delta::text);
    elsif v_delta > 0 then
      v_source := 'kode saldo / refund';
    else
      v_source := 'toko / pemakaian';
    end if;
  end if;
  insert into public.saldo_history (user_id, username, delta, saldo_before, saldo_after, source, detail)
  values (new.id, new.username, v_delta, coalesce(old.saldo, 0), coalesce(new.saldo, 0), v_source, left(v_detail, 300));
  perform set_config('app.saldo_source', '', true);
  perform set_config('app.saldo_detail', '', true);
  return new;
end $$;
revoke all on function public.log_saldo_history() from public;
drop trigger if exists trg_saldo_history on public.app_users;
create trigger trg_saldo_history
  after update of saldo on public.app_users
  for each row execute function public.log_saldo_history();

create or replace function public.admin_get_user_saldo(p_password text, p_username text, p_limit integer default 20)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_user text := lower(trim(coalesce(p_username, '')));
  v_row public.app_users%rowtype;
  v_hist jsonb;
begin
  if not coalesce(public.verify_redem_admin(p_password), false) then raise exception 'unauthorized'; end if;
  if v_user = '' then return jsonb_build_object('ok', false, 'error', 'Username kosong.'); end if;
  select * into v_row from public.app_users where lower(username) = v_user limit 1;
  if not found then return jsonb_build_object('ok', false, 'error', 'User @' || v_user || ' tidak ditemukan.'); end if;
  select coalesce(jsonb_agg(jsonb_build_object(
    'delta', h.delta, 'saldo_before', h.saldo_before, 'saldo_after', h.saldo_after,
    'source', h.source, 'detail', h.detail, 'at', h.created_at
  ) order by h.created_at desc, h.id desc), '[]'::jsonb)
  into v_hist
  from (
    select * from public.saldo_history
    where user_id = v_row.id
    order by created_at desc, id desc
    limit greatest(1, least(coalesce(p_limit, 20), 100))
  ) h;
  return jsonb_build_object(
    'ok', true, 'username', v_row.username, 'role', v_row.role,
    'saldo', coalesce(v_row.saldo, 0), 'bonus_limit', coalesce(v_row.bonus_limit, 0),
    'is_active', v_row.is_active, 'created_at', v_row.created_at, 'last_login_at', v_row.last_login_at,
    'history', v_hist
  );
end $$;
revoke all on function public.admin_get_user_saldo(text, text, integer) from public;
grant execute on function public.admin_get_user_saldo(text, text, integer) to anon, authenticated;

create or replace function public.admin_list_saldo_users(p_password text, p_limit integer default 20)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_out jsonb;
begin
  if not coalesce(public.verify_redem_admin(p_password), false) then raise exception 'unauthorized'; end if;
  select coalesce(jsonb_agg(jsonb_build_object(
    'username', s.username, 'role', s.role, 'saldo', s.saldo, 'bonus_limit', coalesce(s.bonus_limit, 0)
  ) order by s.saldo desc), '[]'::jsonb)
  into v_out
  from (
    select username, role, coalesce(saldo, 0) as saldo, bonus_limit
    from public.app_users
    where coalesce(saldo, 0) > 0
    order by coalesce(saldo, 0) desc
    limit greatest(1, least(coalesce(p_limit, 20), 100))
  ) s;
  return v_out;
end $$;
revoke all on function public.admin_list_saldo_users(text, integer) from public;
grant execute on function public.admin_list_saldo_users(text, integer) to anon, authenticated;
