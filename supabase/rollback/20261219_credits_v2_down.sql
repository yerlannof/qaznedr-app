-- ROLLBACK of credits v2 (SITE 18.12; migrations 20261219000200 + 000300): back to credits v1 exactly. NOT a migration: run by hand only on the word of
-- ПОРЯДОЧЕК/TASKS. Wallets, the ledger and payments stay (balances and history are kept); lost: lot lifetimes
-- (credits stop burning), plan subscriptions, the settings/packs journal. Refused while a plan bought with real money
-- (provider other than test) exists. Checked on a throwaway Postgres 16: v1 + v2 + data + this file -> pg_dump -s
-- equal to v1 alone.
begin;

do $$ begin
  if to_regclass('public.credit_bonus_claims') is not null then
    raise exception 'rollback refused: v2.1 is applied — run 20261219_credits_v21_down.sql first';
  end if;
  if exists (select 1 from public.credit_subscriptions where coalesce(provider, '') <> 'test') then
    raise exception 'rollback refused: plans bought with real money exist';
  end if;
end $$;

-- v1 bodies of the functions v2 replaced (same signatures; privileges are kept by «create or replace»)
create or replace function public._credit_wallet_lock(p_user uuid) returns public.credit_wallets
language plpgsql set search_path = public as $$
declare w public.credit_wallets;
begin
  insert into credit_wallets (user_id) values (p_user) on conflict (user_id) do nothing;
  select * into w from credit_wallets where user_id = p_user for update;
  return w;
end $$;

create or replace function public._credit_write(
  p_user uuid, p_kind text, p_d_balance integer, p_d_held integer, p_action text, p_ref_type text, p_ref text,
  p_idem text, p_actor text, p_cost_usd numeric, p_note text
) returns public.credit_ledger
language plpgsql set search_path = public as $$
declare w credit_wallets; r credit_ledger;
begin
  -- caller holds the wallet lock
  update credit_wallets
     set balance = balance + p_d_balance, held = held + p_d_held, updated_at = now()
   where user_id = p_user
  returning * into w;
  insert into credit_ledger (user_id, kind, d_balance, d_held, action, ref_type, ref, idem_key, balance_after, held_after,
                             actor, cost_usd, note)
  values (p_user, p_kind, p_d_balance, p_d_held, p_action, p_ref_type, p_ref, p_idem, w.balance, w.held,
          p_actor, p_cost_usd, p_note)
  returning * into r;
  return r;
end $$;

create or replace function public.credits_grant(
  p_user uuid, p_n integer, p_kind text, p_ref_type text, p_ref text, p_idem text, p_actor text, p_note text default null
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r credit_ledger; ttl jsonb;
begin
  if p_n is null or p_n <= 0 then raise exception 'credits_grant: n must be > 0'; end if;
  if p_kind not in ('bonus','purchase','adjust') then raise exception 'credits_grant: kind % not allowed', p_kind; end if;
  perform _credit_wallet_lock(p_user);
  select * into r from credit_ledger where idem_key = p_idem;
  if found then
    if r.user_id <> p_user then raise exception 'credits_grant: idem_key % belongs to another user', p_idem; end if;
    return _credit_result(r, 0, true);
  end if;
  r := _credit_write(p_user, p_kind, p_n, 0, null, p_ref_type, p_ref, p_idem, p_actor, null, p_note);
  ttl := credit_setting('credits_ttl_days');
  if p_kind = 'purchase' and ttl is not null and jsonb_typeof(ttl) = 'number' then
    update credit_wallets set expires_at = now() + make_interval(days => (ttl)::text::int) where user_id = p_user;
  end if;
  return _credit_result(r, -p_n, false);
end $$;

create or replace function public.credits_expire() returns integer
language plpgsql security definer set search_path = public as $$
declare w record; k integer := 0;
begin
  for w in select user_id, expires_at from credit_wallets where expires_at < now() and balance > 0 loop
    perform _credit_wallet_lock(w.user_id);
    perform _credit_write(w.user_id, 'expire', -(select balance from credit_wallets where user_id = w.user_id), 0, null,
                          null, null, 'expire:' || w.user_id || ':' || extract(epoch from w.expires_at)::bigint,
                          'system', null, 'credits_ttl_days');
    k := k + 1;
  end loop;
  return k;
end $$;

create or replace function public.payment_mark_paid(p_payment_id uuid, p_provider text, p_provider_tx_id text,
                                                    p_amount_kzt integer)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare p payments_credits; g jsonb;
begin
  select * into p from payments_credits where id = p_payment_id for update;
  if not found then raise exception 'payment_mark_paid: no payment %', p_payment_id; end if;
  if p.provider <> p_provider then raise exception 'payment_mark_paid: provider mismatch'; end if;
  if p.amount_kzt <> p_amount_kzt then raise exception 'payment_mark_paid: amount % <> %', p_amount_kzt, p.amount_kzt; end if;
  if p.status = 'paid' then
    return jsonb_build_object('ok', true, 'repeat', true);
  elsif p.status <> 'created' then
    raise exception 'payment_mark_paid: payment is %', p.status;
  end if;
  update payments_credits set status = 'paid', paid_at = now(), provider_tx_id = p_provider_tx_id where id = p.id;
  g := credits_grant(p.user_id, p.credits, 'purchase', 'payment', p.id::text, 'payment:' || p.id, 'site', null);
  return g || jsonb_build_object('repeat', false);
end $$;

drop function if exists public.credits_refresh(uuid);                -- 20261219000300
drop trigger if exists credit_settings_journal on public.credit_settings;
drop trigger if exists credit_packs_journal on public.credit_packs;
drop function if exists public.credit_config_journal_settings();
drop function if exists public.credit_config_journal_packs();
drop function if exists public._credit_sub_tick(uuid);
drop function if exists public._credit_lots_return(public.credit_ledger);
drop function if exists public._credit_burn_expired(uuid);
drop function if exists public._credit_lots_take(public.credit_ledger, integer);
drop function if exists public._credit_lot_open(public.credit_ledger);
drop table if exists public.credit_config_events, public.credit_lot_moves, public.credit_lots,
  public.credit_subscriptions cascade;
drop function if exists public.credit_v2_append_only();
alter table public.credit_packs drop constraint if exists credit_packs_v2_check;
alter table public.credit_packs drop column if exists kind, drop column if exists valid_days, drop column if exists period;
delete from public.credit_settings
 where key in ('bonus_valid_days', 'topup_valid_days_default', 'invoice_valid_days', 'topup_needs_plan');
-- v1 left the server's default table rights on settings and packs; v2 took writing away: give it back as it was
grant insert, update, delete, truncate on public.credit_settings, public.credit_packs to service_role;

commit;
