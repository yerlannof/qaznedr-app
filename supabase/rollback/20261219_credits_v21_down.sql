-- ROLLBACK of credits v2.1 (SITE 18.12; migration 20261219000400_credits_v21_bonus_guard.sql): back to v2 exactly.
-- NOT a migration: by hand only on the word of ПОРЯДОЧЕК/TASKS. Wallets, ledger and lots stay. Lost: the bonus claims
-- (who got a bonus from which e-mail / device / IP) and the farm sensor; bonus credits become spendable on anything.
-- To go further back to v1: this file first, then 20261219_credits_v2_down.sql.
begin;

-- v2 bodies of the functions v2.1 replaced (same signatures; privileges are kept by «create or replace»)
create or replace function public._credit_lots_take(r public.credit_ledger, p_n integer) returns void
language plpgsql set search_path = public as $$
declare l credit_lots; need integer := p_n; t integer;
begin
  if r.kind = 'expire' then
    update credit_lots set left_n = left_n - p_n where id = r.ref::bigint and user_id = r.user_id and left_n >= p_n;
    if not found then raise exception '_credit_lots_take: expire of lot % short', r.ref; end if;
    insert into credit_lot_moves (ledger_id, lot_id, n) values (r.id, r.ref::bigint, -p_n);
    return;
  end if;
  for l in select * from credit_lots
            where user_id = r.user_id and left_n > 0 and (expires_at is null or expires_at > now())
            order by expires_at nulls last, id
            for update
  loop
    exit when need = 0;
    t := least(need, l.left_n);
    update credit_lots set left_n = left_n - t where id = l.id;
    insert into credit_lot_moves (ledger_id, lot_id, n) values (r.id, l.id, -t);
    need := need - t;
  end loop;
  if need > 0 then raise exception '_credit_lots_take: lots short by % for user % (ledger %)', need, r.user_id, r.id; end if;
end $$;

create or replace function public.credits_spend(
  p_user uuid, p_action text, p_ref_type text, p_ref text, p_n integer, p_idem text, p_actor text,
  p_cost_usd numeric default null
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare w credit_wallets; r credit_ledger;
begin
  if p_n is null or p_n <= 0 then raise exception 'credits_spend: n must be > 0'; end if;
  w := _credit_wallet_lock(p_user);
  select * into r from credit_ledger where idem_key = p_idem;
  if found then
    if r.user_id <> p_user then raise exception 'credits_spend: idem_key % belongs to another user', p_idem; end if;
    return _credit_result(r, 0, true);
  end if;
  if w.balance < p_n then
    return jsonb_build_object('ok', false, 'error', 'no_credits', 'balance', w.balance, 'need', p_n);
  end if;
  r := _credit_write(p_user, 'spend', -p_n, 0, p_action, p_ref_type, p_ref, p_idem, p_actor, p_cost_usd, null);
  return _credit_result(r, p_n, false);
end $$;

create or replace function public.credits_hold(
  p_user uuid, p_action text, p_ref_type text, p_ref text, p_n integer, p_idem text, p_actor text
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare w credit_wallets; r credit_ledger;
begin
  if p_n is null or p_n <= 0 then raise exception 'credits_hold: n must be > 0'; end if;
  w := _credit_wallet_lock(p_user);
  select * into r from credit_ledger where idem_key = p_idem;
  if found then
    if r.user_id <> p_user then raise exception 'credits_hold: idem_key % belongs to another user', p_idem; end if;
    return _credit_result(r, 0, true);
  end if;
  if exists (select 1 from credit_ledger where kind = 'hold' and ref_type = p_ref_type and ref = p_ref) then
    raise exception 'credits_hold: % % already has a hold', p_ref_type, p_ref;
  end if;
  if w.balance < p_n then
    return jsonb_build_object('ok', false, 'error', 'no_credits', 'balance', w.balance, 'need', p_n);
  end if;
  r := _credit_write(p_user, 'hold', -p_n, p_n, p_action, p_ref_type, p_ref, p_idem, p_actor, null, null);
  return _credit_result(r, p_n, false);
end $$;

create or replace function public.report_order_create(p_user uuid, p_block_codes text[], p_idem text)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  w credit_wallets; prev credit_ledger; n integer; k integer; oid uuid; h jsonb; rep uuid; prev_free uuid;
begin
  k := coalesce(array_length(p_block_codes, 1), 0);
  if k = 0 or k > 20 then raise exception 'report_order_create: 1..20 blocks, got %', k; end if;
  if not report_block_codes_ok(p_block_codes) then
    return jsonb_build_object('ok', false, 'error', 'bad_block_code');
  end if;
  w := _credit_wallet_lock(p_user);
  select * into prev from credit_ledger where idem_key = 'order:' || p_idem;
  if found then
    if prev.user_id <> p_user then raise exception 'report_order_create: idem belongs to another user'; end if;
    return jsonb_build_object('ok', true, 'order_id', prev.ref, 'charged', 0, 'balance', w.balance, 'repeat', true);
  end if;
  -- повтор: бесплатный заказ строки резерва не имеет — повтор нажатия ищем по idem_key заказа
  select id into prev_free from report_orders where idem_key = 'order:' || p_idem and user_id = p_user;
  if found then
    return jsonb_build_object('ok', true, 'order_id', prev_free, 'charged', 0, 'balance', w.balance, 'repeat', true,
                              'free_repeat', true);
  end if;
  n := (credit_setting('cost_block_brief'))::text::int * k;
  -- повтор: та же справка тем же блокам ≤ repeat_free_days — без резерва, даже при нулевом балансе.
  -- n передаётся как цена на случай, если при сборке данные блока окажутся новыми (тогда резерв поставит очередь).
  rep := report_repeat_candidate(p_user, p_block_codes);
  if rep is not null then
    oid := gen_random_uuid();
    perform report_order_new(oid, p_user, p_block_codes, n, rep, p_idem);
    return jsonb_build_object('ok', true, 'order_id', oid, 'charged', 0, 'balance', w.balance, 'repeat', false,
                              'free_repeat', true, 'repeat_of', rep);
  end if;
  if w.balance < n then
    return jsonb_build_object('ok', false, 'error', 'no_credits', 'balance', w.balance, 'need', n);
  end if;
  oid := gen_random_uuid();
  perform report_order_new(oid, p_user, p_block_codes, n, null, p_idem);   -- idem_key unique: second guard
  h := credits_hold(p_user, 'block_brief', 'order', oid::text, n, 'order:' || p_idem, 'site');
  if not (h->>'ok')::boolean then raise exception 'report_order_create: hold failed %', h; end if;
  return jsonb_build_object('ok', true, 'order_id', oid, 'charged', n, 'balance', (h->>'balance')::int, 'repeat', false);
end $$;

drop function if exists public.credits_farm_watch(integer, integer);
drop function if exists public.credits_signup_bonus(uuid, text, text, text);
drop function if exists public._credit_spendable(uuid, text);
drop function if exists public._credit_bonus_ok(text);
drop function if exists public.credit_email_norm(text);
drop table if exists public.credit_bonus_claims;
select set_config('qz.actor', 'rollback v2.1', true);
delete from public.credit_settings where key in ('bonus_actions', 'bonus_ip_per_day');

commit;
