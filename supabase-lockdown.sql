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
