-- Credits v2 (SITE 18.12): lots with their own lifetime, plan subscriptions, journal of settings and packs.
-- Erlan 18.12 «вторая пачка»: plans by the month like Higgsfield (plan credits burn at the end of the paid month),
-- top-up packs, signup bonus. Numbers and prices are drafts for Erlan's «да»: this file inserts NO plan or pack rows.
-- Additive over credits v1: new tables, new columns on credit_packs, v1 functions replaced with the SAME signatures
-- (privileges kept by «create or replace»), callers (CONVEYOR's queue, report_order_create, site routes) unchanged.
--
-- Model:
--   credit_lots       a portion of credits with its own expiry (plan month, top-up 90 d, bonus 30 d, adjust: never).
--                     wallet.balance = sum(left_n) of the user's lots: checked by the tests.
--   credit_lot_moves  every take/return of a lot, tied to the ledger row that caused it (append-only).
--   spending order    live lots, earliest expiry first (plan → bonus → top-up in practice), never-expiring last.
--   hold / release    a hold takes from lots; release puts the credits back into the SAME lots; a lot that expired
--                     meanwhile burns at once (ledger row 'expire').
--   expiry            lazy and exact: every wallet operation burns the user's expired lots first, under the wallet
--                     lock; credits_expire() does the same for everyone (cron, for tidy balances on the page).
--   subscriptions     a plan payment opens or extends credit_subscriptions; credits are granted month by month
--                     (a year plan does not give 12 months at once), each month's lot expires at the month's end.
-- Settings / packs: every insert, update and delete is journaled by a trigger (who, old, new), and the site server
-- (service_role) can no longer write them at all: prices change only in the SQL editor, by the owner, with a trace.

-- ── settings (drafts; existing keys untouched) ─────────────────────────────────────────────────────────────────────
insert into public.credit_settings (key, value, note) values
  ('bonus_valid_days',         '30',    'signup bonus credits burn after N days (draft); null = never'),
  ('topup_valid_days_default', '90',    'top-up pack lifetime when the pack row has no valid_days (Higgsfield: 90)'),
  ('invoice_valid_days',       'null',  'credits bought by invoice without a pack: null = never'),
  ('topup_needs_plan',         'true',  'Erlan 18.12: top-up packs are sold only with an active plan (like Higgsfield)')
on conflict (key) do nothing;
-- credits_ttl_days (v1) is no longer read: lifetimes live on lots.

-- ── packs: kind, lifetime, plan period ─────────────────────────────────────────────────────────────────────────────
alter table public.credit_packs add column if not exists kind text not null default 'pack';
alter table public.credit_packs add column if not exists valid_days integer;
alter table public.credit_packs add column if not exists period text;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'credit_packs_v2_check') then
    alter table public.credit_packs add constraint credit_packs_v2_check check (
      kind in ('pack','plan','test')
      and (valid_days is null or valid_days > 0)
      and (period is null or period in ('month','year'))
      and ((kind = 'plan') = (period is not null)));
  end if;
end $$;

-- ── lots ───────────────────────────────────────────────────────────────────────────────────────────────────────────
create table if not exists public.credit_lots (
  id         bigserial primary key,
  user_id    uuid not null references public.marketplace_accounts(id) on delete restrict,
  ledger_id  bigint not null references public.credit_ledger(id),    -- the ledger row that created the lot
  source     text not null check (source in ('plan','pack','bonus','purchase','adjust','return','legacy')),
  credits    integer not null check (credits > 0),
  left_n     integer not null check (left_n >= 0 and left_n <= credits),
  expires_at timestamptz,                                              -- null = never
  created_at timestamptz not null default now()
);
create index if not exists credit_lots_user_live on public.credit_lots (user_id, expires_at) where left_n > 0;

create table if not exists public.credit_lot_moves (
  id        bigserial primary key,
  ledger_id bigint not null references public.credit_ledger(id),
  lot_id    bigint not null references public.credit_lots(id),
  n         integer not null check (n <> 0)                            -- < 0 taken from the lot, > 0 returned
);
create index if not exists credit_lot_moves_ledger on public.credit_lot_moves (ledger_id);
create index if not exists credit_lot_moves_lot on public.credit_lot_moves (lot_id);

create or replace function public.credit_v2_append_only() returns trigger
language plpgsql as $$
begin
  raise exception '% is append-only (% refused)', tg_table_name, tg_op;
end $$;
drop trigger if exists credit_lot_moves_append_only on public.credit_lot_moves;
create trigger credit_lot_moves_append_only before update or delete on public.credit_lot_moves
  for each row execute function public.credit_v2_append_only();

-- ── subscriptions ──────────────────────────────────────────────────────────────────────────────────────────────────
create table if not exists public.credit_subscriptions (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references public.marketplace_accounts(id) on delete restrict,
  pack_id         text not null references public.credit_packs(id),
  status          text not null default 'active' check (status in ('active','ended')),
  period          text not null check (period in ('month','year')),
  started_at      timestamptz not null default now(),
  paid_until      timestamptz not null,
  next_grant_at   timestamptz,                -- next monthly grant; null = all paid months granted
  grants_done     integer not null default 0,
  auto_renew      boolean not null default false,   -- card provider with recurring payments: not chosen yet
  provider        text,
  provider_sub_id text,
  last_payment_id uuid references public.payments_credits(id),
  updated_at      timestamptz not null default now()
);
create unique index if not exists credit_subscriptions_one_active on public.credit_subscriptions (user_id)
  where status = 'active';

-- ── journal of settings and packs ──────────────────────────────────────────────────────────────────────────────────
create table if not exists public.credit_config_events (
  id      bigserial primary key,
  at      timestamptz not null default now(),
  tbl     text not null,
  op      text not null,
  row_key text not null,
  old_row jsonb,
  new_row jsonb,
  actor   text not null,          -- SET qz.actor = '...' before a change in the SQL editor, else the database role
  note    text                    -- SET qz.note = '...' (why: «слово Ерлана 18.12 ...»)
);
drop trigger if exists credit_config_events_append_only on public.credit_config_events;
create trigger credit_config_events_append_only before update or delete on public.credit_config_events
  for each row execute function public.credit_v2_append_only();

-- one trigger function per table: the two tables have different key columns
create or replace function public.credit_config_journal_settings() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into credit_config_events (tbl, op, row_key, old_row, new_row, actor, note)
  values ('credit_settings', tg_op, case when tg_op = 'DELETE' then old.key else new.key end,
          case when tg_op <> 'INSERT' then to_jsonb(old) end, case when tg_op <> 'DELETE' then to_jsonb(new) end,
          coalesce(nullif(current_setting('qz.actor', true), ''), session_user::text),
          nullif(current_setting('qz.note', true), ''));
  return coalesce(new, old);
end $$;
create or replace function public.credit_config_journal_packs() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into credit_config_events (tbl, op, row_key, old_row, new_row, actor, note)
  values ('credit_packs', tg_op, case when tg_op = 'DELETE' then old.id else new.id end,
          case when tg_op <> 'INSERT' then to_jsonb(old) end, case when tg_op <> 'DELETE' then to_jsonb(new) end,
          coalesce(nullif(current_setting('qz.actor', true), ''), session_user::text),
          nullif(current_setting('qz.note', true), ''));
  return coalesce(new, old);
end $$;
drop trigger if exists credit_settings_journal on public.credit_settings;
create trigger credit_settings_journal after insert or update or delete on public.credit_settings
  for each row execute function public.credit_config_journal_settings();
drop trigger if exists credit_packs_journal on public.credit_packs;
create trigger credit_packs_journal after insert or update or delete on public.credit_packs
  for each row execute function public.credit_config_journal_packs();

-- ── internals ──────────────────────────────────────────────────────────────────────────────────────────────────────
-- Where a new positive grant goes and how long it lives (caller may correct expires_at right after, e.g. plan months).
create or replace function public._credit_lot_open(r public.credit_ledger) returns public.credit_lots
language plpgsql set search_path = public as $$
declare src text; exp timestamptz; k credit_packs; d jsonb; l credit_lots;
begin
  if r.kind = 'bonus' then
    src := 'bonus'; d := credit_setting('bonus_valid_days');
  elsif r.kind = 'purchase' and r.ref_type = 'payment' then
    select cp.* into k from payments_credits p join credit_packs cp on cp.id = p.pack_id where p.id::text = r.ref;
    if k.kind = 'plan' then
      src := 'plan'; exp := now() + interval '1 month';
    else
      src := 'pack';
      d := coalesce(to_jsonb(k.valid_days), credit_setting('topup_valid_days_default'));
    end if;
  elsif r.kind = 'purchase' then
    src := 'purchase'; d := credit_setting('invoice_valid_days');
  else
    src := 'adjust';
  end if;
  if exp is null and d is not null and jsonb_typeof(d) = 'number' then
    exp := now() + make_interval(days => (d)::text::int);
  end if;
  insert into credit_lots (user_id, ledger_id, source, credits, left_n, expires_at)
  values (r.user_id, r.id, src, r.d_balance, r.d_balance, exp)
  returning * into l;
  insert into credit_lot_moves (ledger_id, lot_id, n) values (r.id, l.id, r.d_balance);
  return l;
end $$;

-- Take n credits for ledger row r: an 'expire' row burns exactly its lot (ref = lot id); anything else takes from
-- live lots, earliest expiry first. Short of credits in lots = the invariant is broken → abort the whole operation.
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

-- Burn every expired lot of the user (caller holds the wallet lock).
create or replace function public._credit_burn_expired(p_user uuid) returns integer
language plpgsql set search_path = public as $$
declare l credit_lots; k integer := 0; c integer;
begin
  for l in select * from credit_lots
            where user_id = p_user and left_n > 0 and expires_at is not null and expires_at <= now()
            order by id
  loop
    select count(*) into c from credit_lot_moves m join credit_ledger g on g.id = m.ledger_id
     where m.lot_id = l.id and g.kind = 'expire';
    perform _credit_write(p_user, 'expire', -l.left_n, 0, null, null, l.id::text,
                          'expire:lot:' || l.id || ':' || (c + 1), 'system', null, 'lot ' || l.source);
    k := k + 1;
  end loop;
  return k;
end $$;

-- Put back what the source row took: release → the hold; refund → the spend, or the hold of a captured order.
-- Rows from before v2 have no moves: their credits come back as a never-expiring 'return' lot.
create or replace function public._credit_lots_return(r public.credit_ledger) returns void
language plpgsql set search_path = public as $$
declare src_id bigint; s credit_ledger; m record; left_to_return integer := r.d_balance; l credit_lots;
begin
  if r.kind = 'release' then
    select id into src_id from credit_ledger where kind = 'hold' and ref_type = r.ref_type and ref = r.ref;
  elsif r.kind = 'refund' then
    select * into s from credit_ledger where id = r.ref::bigint;
    if s.kind = 'spend' then
      src_id := s.id;
    else
      select id into src_id from credit_ledger where kind = 'hold' and ref_type = s.ref_type and ref = s.ref;
    end if;
  end if;
  for m in select lot_id, -sum(n)::integer as taken from credit_lot_moves
            where ledger_id = src_id and n < 0 group by lot_id order by lot_id
  loop
    exit when left_to_return = 0;
    update credit_lots set left_n = left_n + least(m.taken, left_to_return) where id = m.lot_id;
    insert into credit_lot_moves (ledger_id, lot_id, n) values (r.id, m.lot_id, least(m.taken, left_to_return));
    left_to_return := left_to_return - least(m.taken, left_to_return);
  end loop;
  if left_to_return > 0 then
    insert into credit_lots (user_id, ledger_id, source, credits, left_n, expires_at)
    values (r.user_id, r.id, 'return', left_to_return, left_to_return, null) returning * into l;
    insert into credit_lot_moves (ledger_id, lot_id, n) values (r.id, l.id, left_to_return);
  end if;
  perform _credit_burn_expired(r.user_id);    -- a lot that expired while the credits were held burns now
end $$;

-- v1 signature. The wallet row and the ledger row as before, then the lots follow the ledger row.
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
  if p_d_balance < 0 then
    perform _credit_lots_take(r, -p_d_balance);
  elsif p_d_balance > 0 and p_kind in ('release','refund') then
    perform _credit_lots_return(r);
  elsif p_d_balance > 0 then
    perform _credit_lot_open(r);
  end if;
  -- nearest expiry, for the page only
  update credit_wallets set expires_at = (select min(expires_at) from credit_lots
                                           where user_id = p_user and left_n > 0 and expires_at > now())
   where user_id = p_user;
  return r;
end $$;

-- Grant the due months of the user's active plan; end a plan whose paid time is over (caller holds the lock).
create or replace function public._credit_sub_tick(p_user uuid) returns integer
language plpgsql set search_path = public as $$
declare s credit_subscriptions; k credit_packs; r credit_ledger; idem text; g integer := 0;
begin
  for s in select * from credit_subscriptions where user_id = p_user and status = 'active' for update loop
    select * into k from credit_packs where id = s.pack_id;
    while s.next_grant_at is not null and s.next_grant_at <= now() and s.next_grant_at < s.paid_until loop
      idem := 'sub:' || s.id || ':' || (s.grants_done + 1);
      if not exists (select 1 from credit_ledger where idem_key = idem) then
        r := _credit_write(p_user, 'purchase', k.credits, 0, null, 'payment', s.last_payment_id::text, idem,
                           'system', null, 'plan ' || k.id || ' month ' || (s.grants_done + 1));
        update credit_lots set source = 'plan', expires_at = s.next_grant_at + interval '1 month'
         where ledger_id = r.id;
        g := g + 1;
      end if;
      s.grants_done := s.grants_done + 1;
      s.next_grant_at := s.started_at + make_interval(months => s.grants_done);
    end loop;
    if s.next_grant_at is not null and s.next_grant_at >= s.paid_until then s.next_grant_at := null; end if;
    if now() >= s.paid_until then s.status := 'ended'; s.next_grant_at := null; end if;
    update credit_subscriptions
       set grants_done = s.grants_done, next_grant_at = s.next_grant_at, status = s.status, updated_at = now()
     where id = s.id;
  end loop;
  if g > 0 then
    update credit_wallets set expires_at = (select min(expires_at) from credit_lots
                                             where user_id = p_user and left_n > 0 and expires_at > now())
     where user_id = p_user;
  end if;
  return g;
end $$;

-- v1 signature. Lock, then bring the wallet up to date: due plan months in, expired lots out.
create or replace function public._credit_wallet_lock(p_user uuid) returns public.credit_wallets
language plpgsql set search_path = public as $$
declare w public.credit_wallets;
begin
  insert into credit_wallets (user_id) values (p_user) on conflict (user_id) do nothing;
  perform 1 from credit_wallets where user_id = p_user for update;
  perform _credit_sub_tick(p_user);
  perform _credit_burn_expired(p_user);
  select * into w from credit_wallets where user_id = p_user;
  return w;
end $$;

-- ── public functions (same signatures as v1; privileges kept) ──────────────────────────────────────────────────────
-- v1 credits_grant without the wallet-wide ttl: lifetimes are on lots now.
create or replace function public.credits_grant(
  p_user uuid, p_n integer, p_kind text, p_ref_type text, p_ref text, p_idem text, p_actor text, p_note text default null
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r credit_ledger;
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
  return _credit_result(r, -p_n, false);
end $$;

create or replace function public.credits_expire() returns integer
language plpgsql security definer set search_path = public as $$
declare u uuid; k integer := 0;
begin
  for u in select distinct user_id from credit_lots
            where left_n > 0 and expires_at is not null and expires_at <= now()
           union
           select user_id from credit_subscriptions
            where status = 'active' and (next_grant_at <= now() or paid_until <= now())
  loop
    perform _credit_wallet_lock(u);
    k := k + 1;
  end loop;
  return k;
end $$;

-- Payment: a plan opens or extends the subscription (credits month by month); anything else grants a lot as in v1.
create or replace function public.payment_mark_paid(p_payment_id uuid, p_provider text, p_provider_tx_id text,
                                                    p_amount_kzt integer)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare p payments_credits; k credit_packs; s credit_subscriptions; g jsonb; w credit_wallets; months integer;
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
  select * into k from credit_packs where id = p.pack_id;
  if k.kind <> 'plan' then
    g := credits_grant(p.user_id, p.credits, 'purchase', 'payment', p.id::text, 'payment:' || p.id, 'site', null);
    return g || jsonb_build_object('repeat', false);
  end if;
  months := case k.period when 'year' then 12 else 1 end;
  perform _credit_wallet_lock(p.user_id);                 -- also ends a plan whose time is over
  select * into s from credit_subscriptions where user_id = p.user_id and status = 'active' for update;
  if found and s.pack_id = k.id then
    update credit_subscriptions
       set paid_until = paid_until + make_interval(months => months),
           next_grant_at = coalesce(next_grant_at, started_at + make_interval(months => grants_done)),
           last_payment_id = p.id, updated_at = now()
     where id = s.id;
  else
    if found then
      -- another plan: the old one stops granting; its credits already given live to the end of their month
      update credit_subscriptions set status = 'ended', next_grant_at = null, updated_at = now() where id = s.id;
    end if;
    insert into credit_subscriptions (user_id, pack_id, period, paid_until, next_grant_at, last_payment_id, provider)
    values (p.user_id, k.id, k.period, now() + make_interval(months => months), now(), p.id, p.provider);
  end if;
  w := _credit_wallet_lock(p.user_id);                    -- grants the month that is due now
  return jsonb_build_object('ok', true, 'repeat', false, 'plan', k.id, 'balance', w.balance, 'held', w.held);
end $$;

-- ── existing balances become lots (once; no-op on a fresh database) ────────────────────────────────────────────────
with born as (
  insert into public.credit_lots (user_id, ledger_id, source, credits, left_n, expires_at)
  select w.user_id, (select max(id) from public.credit_ledger g where g.user_id = w.user_id), 'legacy', w.balance,
         w.balance, w.expires_at
    from public.credit_wallets w
   where w.balance > 0 and not exists (select 1 from public.credit_lots l where l.user_id = w.user_id)
  returning id, ledger_id, credits
)
insert into public.credit_lot_moves (ledger_id, lot_id, n) select ledger_id, id, credits from born;

-- ── access: server only ────────────────────────────────────────────────────────────────────────────────────────────
alter table public.credit_lots          enable row level security;
alter table public.credit_lot_moves     enable row level security;
alter table public.credit_subscriptions enable row level security;
alter table public.credit_config_events enable row level security;
revoke all on public.credit_lots, public.credit_lot_moves, public.credit_subscriptions, public.credit_config_events
  from public, anon, authenticated, service_role;
revoke all on sequence public.credit_lots_id_seq, public.credit_lot_moves_id_seq, public.credit_config_events_id_seq
  from public, anon, authenticated, service_role;
grant select on public.credit_lots, public.credit_subscriptions to service_role;     -- the account page reads them
-- ПОРЯДОЧЕК 18.12: the server no longer writes settings or packs (prices); reading stays.
revoke insert, update, delete, truncate on public.credit_settings, public.credit_packs from service_role;
grant select on public.credit_settings, public.credit_packs to service_role;

do $$
declare f text;
begin
  for f in select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public'
              and p.proname in ('_credit_lot_open','_credit_lots_take','_credit_burn_expired','_credit_lots_return',
                                '_credit_sub_tick','credit_v2_append_only','credit_config_journal_settings',
                                'credit_config_journal_packs')
  loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', f);
  end loop;
end $$;
