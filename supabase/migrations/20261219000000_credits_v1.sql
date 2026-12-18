-- Credits v1 (product plan 18.12, Erlan: credit packs, card payment online; paper relay/SITE_TO_TASKS_payments_credits_2026-12-18.md).
-- Server-only, like ext_*: RLS on, no policies, no grants to anon/authenticated; functions run as owner and are EXECUTE-able
-- only by service_role (the site server). The card provider is NOT chosen yet (Erlan 18.12 «потом решим»): payments are
-- provider-agnostic (provider text + provider_tx_id), the site plugs a provider in by an adapter, not by schema.
--
-- Money truth = credit_ledger (append-only; UPDATE/DELETE refused by trigger). credit_wallets is a cache that only the
-- functions below change, under a row lock (FOR UPDATE), so a balance can never go negative and nothing is charged twice:
-- every write has an idem_key (UNIQUE) and a repeat with the same key returns the first result.
--
-- Field moves per kind:   bonus|purchase|refund|adjust(+)  d_balance +n
--                         spend|expire|adjust(-)           d_balance -n
--                         hold                             d_balance -n, d_held +n
--                         capture                          d_held -n
--                         release                          d_balance +n, d_held -n
-- Open questions of Erlan are settings, not code (TASKS 18.12): credit lifetime, charging a «не нашёл» answer, prices, bonus.
-- Users: the site signs in with next-auth, not Supabase Auth. session.user.id = public.marketplace_accounts.id (uuid),
-- so every user_id here references marketplace_accounts. The env admin ('env-admin:…') has no wallet.

create extension if not exists pgcrypto;

-- ── settings ─────────────────────────────────────────────────────────────────────────────────────────────────────────
create table if not exists public.credit_settings (
  key        text primary key,
  value      jsonb not null,
  note       text,
  updated_at timestamptz not null default now(),
  updated_by text not null default 'migration'
);
insert into public.credit_settings (key, value, note) values
  ('cost_block_open',          '1',     'open a block in the plugin (draft of the plan, Erlan approves)'),
  ('cost_block_brief',         '30',    'one block in «Справка по блоку», per block (draft 20–50)'),
  ('cost_geolog_q',            '3',     'one question to the digital geologist (draft 2–5)'),
  ('repeat_free_days',         '30',    'same user re-opens the same block within N days: free'),
  ('charge_empty_block',       'false', 'block with nothing found: free'),
  ('charge_geolog_not_found',  'false', 'answer «не нашёл в отчётах»: open question to Erlan; false = hold is released'),
  ('signup_bonus',             '0',     'bonus on registration: open question to Erlan'),
  ('account_free_opens_per_day','0',    'plugin key from the account: new blocks per day before credits are charged (plan: 0)'),
  ('credits_ttl_days',         'null',  'credits burn N days after the last purchase; null = never (open question to Erlan)')
on conflict (key) do nothing;

create or replace function public.credit_setting(p_key text) returns jsonb
language sql stable set search_path = public as $$
  select value from public.credit_settings where key = p_key
$$;

-- ── packs, wallets, ledger, payments ─────────────────────────────────────────────────────────────────────────────────
create table if not exists public.credit_packs (
  id         text primary key,
  credits    integer not null check (credits > 0),
  price_kzt  integer check (price_kzt > 0),          -- null until Erlan names prices in tenge
  active     boolean not null default false,
  sort       smallint not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.credit_wallets (
  user_id    uuid primary key references public.marketplace_accounts(id) on delete restrict,
  balance    integer not null default 0 check (balance >= 0),
  held       integer not null default 0 check (held >= 0),
  expires_at timestamptz,                             -- set only when credits_ttl_days is not null
  updated_at timestamptz not null default now()
);

create table if not exists public.credit_ledger (
  id            bigserial primary key,
  at            timestamptz not null default now(),
  user_id       uuid not null references public.marketplace_accounts(id) on delete restrict,
  kind          text not null check (kind in ('bonus','purchase','spend','hold','capture','release','refund','adjust','expire')),
  d_balance     integer not null,
  d_held        integer not null default 0,
  action        text check (action in ('block_open','block_brief','geolog_q')),
  ref_type      text check (ref_type in ('block','order','question','payment','invoice','ledger','signup','admin')),
  ref           text,
  idem_key      text not null unique,
  balance_after integer not null,
  held_after    integer not null,
  actor         text not null,                        -- system | conveyor | site | admin:<uuid>
  cost_usd      numeric(10,4),                        -- our own cost of the action, for TASKS
  note          text
);
create index if not exists credit_ledger_user_at on public.credit_ledger (user_id, at desc);
create index if not exists credit_ledger_ref on public.credit_ledger (ref_type, ref, kind);

create or replace function public.credit_ledger_append_only() returns trigger
language plpgsql as $$
begin
  raise exception 'credit_ledger is append-only (% refused)', tg_op;
end $$;
drop trigger if exists credit_ledger_no_update on public.credit_ledger;
create trigger credit_ledger_no_update before update or delete on public.credit_ledger
  for each row execute function public.credit_ledger_append_only();
drop trigger if exists credit_ledger_no_truncate on public.credit_ledger;
create trigger credit_ledger_no_truncate before truncate on public.credit_ledger
  for each statement execute function public.credit_ledger_append_only();

create table if not exists public.payments_credits (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references public.marketplace_accounts(id) on delete restrict,
  provider       text not null,                       -- adapter name: test | manual | <card provider, when chosen>
  provider_tx_id text,
  pack_id        text not null references public.credit_packs(id),
  credits        integer not null check (credits > 0),
  amount_kzt     integer not null check (amount_kzt >= 0),
  status         text not null default 'created' check (status in ('created','paid','failed','refunded')),
  created_at     timestamptz not null default now(),
  paid_at        timestamptz,
  unique (provider, provider_tx_id)
);
create index if not exists payments_credits_user on public.payments_credits (user_id, created_at desc);

-- plugin keys issued from the account page (null = old anonymous / pilot keys, they keep the old daily limit)
alter table public.ext_installs add column if not exists user_id uuid references public.marketplace_accounts(id) on delete restrict;
create index if not exists ext_installs_user on public.ext_installs (user_id) where user_id is not null;

-- ── internals ────────────────────────────────────────────────────────────────────────────────────────────────────────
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

create or replace function public._credit_result(r public.credit_ledger, p_charged integer, p_repeat boolean)
returns jsonb language sql immutable as $$
  select jsonb_build_object('ok', true, 'ledger_id', r.id, 'charged', p_charged, 'balance', r.balance_after,
                            'held', r.held_after, 'repeat', p_repeat)
$$;

-- ── public functions (service_role only) ─────────────────────────────────────────────────────────────────────────────

-- bonus | purchase | adjust (+). Idempotent by p_idem.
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

-- Charge now. Not enough credits → {ok:false,error:'no_credits'} and nothing is written.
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

-- Plugin «open a block»: the rules live here so the route cannot get them wrong.
-- Empty block → free (setting); same user + same block within repeat_free_days → free; else cost_block_open.
create or replace function public.credits_block_open(p_user uuid, p_block text, p_found boolean, p_actor text default 'site')
returns jsonb
language plpgsql security definer set search_path = public as $$
declare w credit_wallets; n integer; k integer; days integer; last_at timestamptz;
begin
  if p_block is null or p_block !~ '^[A-Za-z0-9._:()-]{1,64}$' then raise exception 'credits_block_open: bad block code'; end if;
  w := _credit_wallet_lock(p_user);
  if not p_found and not coalesce((credit_setting('charge_empty_block'))::text::boolean, false) then
    return jsonb_build_object('ok', true, 'charged', 0, 'balance', w.balance, 'free', 'empty');
  end if;
  days := coalesce((credit_setting('repeat_free_days'))::text::int, 0);
  select max(at) into last_at from credit_ledger
   where user_id = p_user and kind = 'spend' and action = 'block_open' and ref_type = 'block' and ref = p_block
     and not exists (select 1 from credit_ledger x where x.kind = 'refund' and x.ref_type = 'ledger'
                                                     and x.ref = credit_ledger.id::text);
  if last_at is not null and last_at > now() - make_interval(days => days) then
    return jsonb_build_object('ok', true, 'charged', 0, 'balance', w.balance, 'free', 'repeat');
  end if;
  n := (credit_setting('cost_block_open'))::text::int;
  -- idem = n-th charge of this user for this block (counted under the wallet lock): a retry inside one request repeats
  -- the same number, a new open after a refund or after the free window gets the next one.
  select count(*) into k from credit_ledger
   where user_id = p_user and kind = 'spend' and action = 'block_open' and ref_type = 'block' and ref = p_block;
  return credits_spend(p_user, 'block_open', 'block', p_block, n, 'open:' || p_user || ':' || p_block || ':' || (k + 1), p_actor);
end $$;

-- Reserve for an action that finishes later (question to the geologist; orders use report_order_create).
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

-- Close a hold: capture (charge) or release (give back). Idempotent; capture after release and back is refused.
create or replace function public._credits_settle(p_ref_type text, p_ref text, p_kind text, p_actor text, p_note text,
                                                  p_cost_usd numeric)
returns jsonb
language plpgsql set search_path = public as $$
declare h credit_ledger; done credit_ledger; r credit_ledger; n integer;
begin
  select * into h from credit_ledger where kind = 'hold' and ref_type = p_ref_type and ref = p_ref;
  if not found then raise exception 'credits_%: no hold for % %', p_kind, p_ref_type, p_ref; end if;
  perform _credit_wallet_lock(h.user_id);
  select * into done from credit_ledger
   where kind in ('capture','release') and ref_type = p_ref_type and ref = p_ref;
  if found then
    if done.kind = p_kind then return _credit_result(done, 0, true); end if;
    raise exception 'credits_%: % % is already %', p_kind, p_ref_type, p_ref, done.kind;
  end if;
  n := h.d_held;
  if p_kind = 'capture' then
    r := _credit_write(h.user_id, 'capture', 0, -n, h.action, p_ref_type, p_ref, 'capture:' || p_ref_type || ':' || p_ref,
                       p_actor, p_cost_usd, p_note);
    return _credit_result(r, n, false);
  else
    r := _credit_write(h.user_id, 'release', n, -n, h.action, p_ref_type, p_ref, 'release:' || p_ref_type || ':' || p_ref,
                       p_actor, null, p_note);
    return _credit_result(r, -n, false);
  end if;
end $$;

-- Orders (CONVEYOR's report_order_step calls these inside its own transaction; contract agreed 18.12).
create or replace function public.credits_capture(p_order_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin perform _credits_settle('order', p_order_id::text, 'capture', 'conveyor', null, null); end $$;

create or replace function public.credits_release(p_order_id uuid, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
begin perform _credits_settle('order', p_order_id::text, 'release', 'conveyor', p_reason, null); end $$;

-- Question to the digital geologist: answered with a page address → capture;
-- «не нашёл» → capture only if charge_geolog_not_found; failure/timeout → release.
create or replace function public.credits_question_settle(p_question_id text, p_outcome text, p_cost_usd numeric default null)
returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if p_outcome = 'answered'
     or (p_outcome = 'not_found' and coalesce((credit_setting('charge_geolog_not_found'))::text::boolean, false)) then
    return _credits_settle('question', p_question_id, 'capture', 'site', p_outcome, p_cost_usd);
  elsif p_outcome in ('not_found','failed','timeout') then
    return _credits_settle('question', p_question_id, 'release', 'site', p_outcome, p_cost_usd);
  end if;
  raise exception 'credits_question_settle: unknown outcome %', p_outcome;
end $$;

-- Give back a spend or a capture (server failure after charging, or by hand from the admin page; reason required).
create or replace function public.credits_refund(p_ledger_id bigint, p_reason text, p_actor text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare s credit_ledger; r credit_ledger; n integer;
begin
  if coalesce(trim(p_reason), '') = '' then raise exception 'credits_refund: reason required'; end if;
  select * into s from credit_ledger where id = p_ledger_id;
  if not found then raise exception 'credits_refund: no ledger row %', p_ledger_id; end if;
  if s.kind not in ('spend','capture') then raise exception 'credits_refund: only spend/capture, got %', s.kind; end if;
  perform _credit_wallet_lock(s.user_id);
  select * into r from credit_ledger where idem_key = 'refund:' || p_ledger_id;
  if found then return _credit_result(r, 0, true); end if;
  n := case when s.kind = 'spend' then -s.d_balance else -s.d_held end;
  r := _credit_write(s.user_id, 'refund', n, 0, s.action, 'ledger', s.id::text, 'refund:' || p_ledger_id,
                     p_actor, null, p_reason);
  return _credit_result(r, -n, false);
end $$;

-- Payments: provider-agnostic. The adapter verifies the provider's signed notice; only then the route calls this.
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

-- Lifetime (only if credits_ttl_days is set): burn the free balance of wallets past expires_at. Held credits are not touched.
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

-- ── access: server only ──────────────────────────────────────────────────────────────────────────────────────────────
alter table public.credit_settings  enable row level security;
alter table public.credit_packs     enable row level security;
alter table public.credit_wallets   enable row level security;
alter table public.credit_ledger    enable row level security;
alter table public.payments_credits enable row level security;
revoke all on public.credit_settings, public.credit_packs, public.credit_wallets, public.credit_ledger,
              public.payments_credits from public, anon, authenticated;
revoke all on sequence public.credit_ledger_id_seq from public, anon, authenticated;
-- The server (service_role) may read wallets and the ledger, but changes them only through the functions above.
revoke insert, update, delete, truncate on public.credit_wallets, public.credit_ledger from service_role;
grant select on public.credit_wallets, public.credit_ledger to service_role;
revoke all on sequence public.credit_ledger_id_seq from service_role;

do $$
declare f text;
begin
  for f in select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public'
              and (p.proname like 'credit%' or p.proname like '\_credit%' or p.proname = 'payment_mark_paid')
  loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
  end loop;
end $$;
grant execute on function
  public.credits_grant(uuid, integer, text, text, text, text, text, text),
  public.credits_spend(uuid, text, text, text, integer, text, text, numeric),
  public.credits_block_open(uuid, text, boolean, text),
  public.credits_hold(uuid, text, text, text, integer, text, text),
  public.credits_question_settle(text, text, numeric),
  public.credits_refund(bigint, text, text),
  public.payment_mark_paid(uuid, text, text, integer),
  public.credits_expire()
to service_role;
revoke all on function public.credits_capture(uuid), public.credits_release(uuid, text),
                       public._credits_settle(text, text, text, text, text, numeric),
                       public._credit_write(uuid, text, integer, integer, text, text, text, text, text, numeric, text),
                       public._credit_wallet_lock(uuid)
  from service_role;   -- Supabase default privileges grant new functions to service_role: take it back explicitly
-- credits_capture / credits_release: NO grant to service_role or the worker key. Only the owner of CONVEYOR's
-- report_order_step (SECURITY DEFINER) calls them, so an order is charged or refunded only through a checked status move.
