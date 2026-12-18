-- credits v2.1 — bonus guard (SITE 18.12). Erlan's button 21:18 18.12 «Бесплатная защита сейчас, SMS потом»
-- (relay/TASKS_ERLAN_BUTTONS_2026-12-16.md, «кнопка антиферма»), options 1+2 of relay/SITE_TO_TASKS_antifarm_options:
--   1. bonus credits pay only for the actions in setting bonus_actions (block_open, geolog_q) — never for a brief;
--   2. one signup bonus per normalized e-mail (Gmail dots and «+tag» folded), per device (site cookie), and at most
--      bonus_ip_per_day bonuses from one IP in 24 h (the IP is stored only as an HMAC made by the site);
--   sensor: credits_farm_watch() — accounts per device / per IP in a window, for TASKS («похоже на ферму» → SMS).
-- Applied after 20261219000200 and 000300. No begin/commit — run the file whole. Same signatures as before.

do $$ begin perform set_config('qz.actor', 'migration 20261219000400', false);
            perform set_config('qz.note', 'Erlan 18.12 кнопка антиферма: варианты 1+2', false); end $$;
insert into public.credit_settings (key, value, note) values
  ('bonus_actions',     '["block_open", "geolog_q"]', 'v2.1: bonus credits pay only for these actions (Erlan 18.12)'),
  ('bonus_ip_per_day',  '3',                          'v2.1: at most N signup bonuses from one IP in 24 h')
on conflict (key) do nothing;
do $$ begin perform set_config('qz.actor', '', false); perform set_config('qz.note', '', false); end $$;

-- ── signup bonus claims: one row per account (its first cabinet visit), also the farm sensor's data ─────────────────
create table if not exists public.credit_bonus_claims (
  user_id    uuid primary key references public.marketplace_accounts(id),
  at         timestamptz not null default now(),
  email_norm text,
  device     text,                    -- random id from the site's long-lived cookie
  ip_hash    text,                    -- HMAC of the IP made by the site; the raw IP is never stored
  outcome    text not null check (outcome in ('granted', 'email_used', 'device_used', 'ip_limit', 'off', 'legacy'))
);
create unique index if not exists credit_bonus_claims_email on public.credit_bonus_claims (email_norm)
  where outcome in ('granted', 'legacy') and email_norm is not null;
create unique index if not exists credit_bonus_claims_device on public.credit_bonus_claims (device)
  where outcome in ('granted', 'legacy') and device is not null;
create index if not exists credit_bonus_claims_ip on public.credit_bonus_claims (ip_hash, at);

-- ── helpers ────────────────────────────────────────────────────────────────────────────────────────────────────────
create or replace function public.credit_email_norm(p_email text) returns text
language sql immutable set search_path = public as $$
  -- lower; «+tag» dropped everywhere; Gmail: dots dropped and googlemail.com = gmail.com
  select case
    when p_email is null or position('@' in p_email) = 0 then null
    else (select case when d in ('gmail.com', 'googlemail.com')
                      then replace(split_part(l, '+', 1), '.', '') || '@gmail.com'
                      else split_part(l, '+', 1) || '@' || d end
            from (select split_part(lower(btrim(p_email)), '@', 1) l,
                         split_part(lower(btrim(p_email)), '@', 2) d) x)
  end
$$;

create or replace function public._credit_bonus_ok(p_action text) returns boolean
language sql stable set search_path = public as $$
  -- no action (admin adjust and the like) → any lot; otherwise bonus only for bonus_actions
  select p_action is null
      or coalesce(credit_setting('bonus_actions') ? p_action, false)
$$;

create or replace function public._credit_spendable(p_user uuid, p_action text) returns integer
language sql stable set search_path = public as $$
  select coalesce(sum(left_n), 0)::int from public.credit_lots
   where user_id = p_user and left_n > 0 and (expires_at is null or expires_at > now())
     and (source <> 'bonus' or _credit_bonus_ok(p_action))
$$;

-- ── replaced with the same signatures: lots for a non-bonus action skip bonus lots; checks count spendable ────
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
              and (source <> 'bonus' or _credit_bonus_ok(r.action))           -- v2.1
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
  if _credit_spendable(p_user, p_action) < p_n then                    -- v2.1: bonus only for bonus_actions
    return jsonb_build_object('ok', false, 'error', 'no_credits', 'balance', w.balance, 'need', p_n,
                              'bonus_only', w.balance - _credit_spendable(p_user, p_action));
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
  if _credit_spendable(p_user, p_action) < p_n then                    -- v2.1: bonus only for bonus_actions
    return jsonb_build_object('ok', false, 'error', 'no_credits', 'balance', w.balance, 'need', p_n,
                              'bonus_only', w.balance - _credit_spendable(p_user, p_action));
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
  if _credit_spendable(p_user, 'block_brief') < n then                  -- v2.1: a brief is never paid by bonus
    return jsonb_build_object('ok', false, 'error', 'no_credits', 'balance', w.balance, 'need', n,
                              'bonus_only', w.balance - _credit_spendable(p_user, 'block_brief'));
  end if;
  oid := gen_random_uuid();
  perform report_order_new(oid, p_user, p_block_codes, n, null, p_idem);   -- idem_key unique: second guard
  h := credits_hold(p_user, 'block_brief', 'order', oid::text, n, 'order:' || p_idem, 'site');
  if not (h->>'ok')::boolean then raise exception 'report_order_create: hold failed %', h; end if;
  return jsonb_build_object('ok', true, 'order_id', oid, 'charged', n, 'balance', (h->>'balance')::int, 'repeat', false);
end $$;

-- ── signup bonus with the guard (replaces the site's direct credits_grant 'signup:<user>') ────────────────────────
create or replace function public.credits_signup_bonus(p_user uuid, p_email text, p_device text, p_ip_hash text)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare c credit_bonus_claims; n integer; e text := credit_email_norm(p_email); o text; per_ip integer;
begin
  if p_user is null then raise exception 'user required'; end if;
  perform _credit_wallet_lock(p_user);
  select * into c from credit_bonus_claims where user_id = p_user;
  if found then return jsonb_build_object('ok', true, 'repeat', true, 'outcome', c.outcome); end if;
  -- a bonus given before v2.1 (site's direct grant): record it so its e-mail and device count as used
  if exists (select 1 from credit_ledger where idem_key = 'signup:' || p_user) then
    -- at = when the bonus was given, not this visit: old users on one IP must not look like a farm today
    insert into credit_bonus_claims (user_id, at, email_norm, device, ip_hash, outcome)
    values (p_user, (select at from credit_ledger where idem_key = 'signup:' || p_user),
            e, nullif(p_device, ''), nullif(p_ip_hash, ''), 'legacy') on conflict do nothing;
    return jsonb_build_object('ok', true, 'repeat', true, 'outcome', 'legacy');
  end if;
  n := coalesce((credit_setting('signup_bonus'))::text::int, 0);
  per_ip := coalesce((credit_setting('bonus_ip_per_day'))::text::int, 3);
  -- two new accounts with the same e-mail / device at the same moment: one waits for the other
  if e is not null then perform pg_advisory_xact_lock(hashtext('qz-bonus-email:' || e)); end if;
  if nullif(p_device, '') is not null then perform pg_advisory_xact_lock(hashtext('qz-bonus-device:' || p_device)); end if;
  if nullif(p_ip_hash, '') is not null then perform pg_advisory_xact_lock(hashtext('qz-bonus-ip:' || p_ip_hash)); end if;
  o := case
    when n <= 0 then 'off'
    when e is not null and exists (select 1 from credit_bonus_claims where email_norm = e and outcome in ('granted', 'legacy'))
      then 'email_used'
    when nullif(p_device, '') is not null
         and exists (select 1 from credit_bonus_claims where device = p_device and outcome in ('granted', 'legacy'))
      then 'device_used'
    when nullif(p_ip_hash, '') is not null
         and (select count(*) from credit_bonus_claims where ip_hash = p_ip_hash and outcome in ('granted', 'legacy')
               and at > now() - interval '24 hours') >= per_ip
      then 'ip_limit'
    else 'granted' end;
  insert into credit_bonus_claims (user_id, email_norm, device, ip_hash, outcome)
  values (p_user, e, nullif(p_device, ''), nullif(p_ip_hash, ''), o);
  if o = 'granted' then
    perform credits_grant(p_user, n, 'bonus', 'signup', p_user::text, 'signup:' || p_user, 'system');
  end if;
  return jsonb_build_object('ok', true, 'repeat', false, 'outcome', o, 'bonus', case when o = 'granted' then n else 0 end);
end $$;

-- ── farm sensor: groups of accounts on one device / one IP in the last p_hours ────────────────────────────────────
create or replace function public.credits_farm_watch(p_hours integer default 24, p_min integer default 3)
returns table (grp text, grp_key text, accounts bigint, bonuses bigint, refused bigint, paid bigint,
               first_at timestamptz, last_at timestamptz)
language sql stable security definer set search_path = public as $$
  with w as (select * from credit_bonus_claims where at > now() - make_interval(hours => p_hours)),
  g as (
    select 'device'::text grp, device grp_key, user_id, outcome, at from w where device is not null
    union all
    select 'ip', ip_hash, user_id, outcome, at from w where ip_hash is not null)
  select g.grp, left(g.grp_key, 12), count(*),
         count(*) filter (where outcome in ('granted', 'legacy')),
         count(*) filter (where outcome in ('email_used', 'device_used', 'ip_limit')),
         count(*) filter (where exists (select 1 from credit_ledger l where l.user_id = g.user_id and l.kind = 'purchase')),
         min(at), max(at)
    from g group by g.grp, g.grp_key having count(*) >= p_min
   order by count(*) desc
$$;

-- ── access ─────────────────────────────────────────────────────────────────────────────────────────────────────────
alter table public.credit_bonus_claims enable row level security;
revoke all on public.credit_bonus_claims from public, anon, authenticated, service_role;
revoke all on function public._credit_bonus_ok(text), public._credit_spendable(uuid, text)
  from public, anon, authenticated, service_role;
revoke all on function public.credit_email_norm(text) from public, anon, authenticated;
revoke all on function public.credits_signup_bonus(uuid, text, text, text), public.credits_farm_watch(integer, integer)
  from public, anon, authenticated;
grant execute on function public.credits_signup_bonus(uuid, text, text, text), public.credits_farm_watch(integer, integer)
  to service_role;
