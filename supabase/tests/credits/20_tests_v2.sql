\set ON_ERROR_STOP 1
-- credits v2: lots, lifetimes, plans, journal. Runs after 00_stubs + 4 migrations; b already has a v1-era balance + hold.
create or replace function pg_temp.ok(c boolean, msg text) returns void language plpgsql as $$
begin if not coalesce(c,false) then raise exception 'FAIL: %', msg; end if; raise notice 'ok  %', msg; end $$;
create or replace function pg_temp.inv() returns boolean language sql as $$
  select not exists (
    select 1 from credit_wallets w
     where w.balance <> coalesce((select sum(left_n) from credit_lots l where l.user_id = w.user_id), 0)
        or w.balance <> coalesce((select sum(d_balance) from credit_ledger g where g.user_id = w.user_id), 0)
        or w.held <> coalesce((select sum(d_held) from credit_ledger g where g.user_id = w.user_id), 0))
  and not exists (
    select 1 from credit_lots l
     where l.left_n <> (select coalesce(sum(n), 0) from credit_lot_moves m where m.lot_id = l.id))
$$;
insert into marketplace_accounts values ('00000000-0000-0000-0000-00000000000c'), ('00000000-0000-0000-0000-00000000000d');

-- owner sets up plans and packs in the SQL editor: journaled with actor and reason
set qz.actor = 'admin:test'; set qz.note = 'draft grid 18.12';
insert into credit_packs (id, credits, price_kzt, active, kind, period) values ('plan-m', 150, 29900, true, 'plan', 'month');
insert into credit_packs (id, credits, price_kzt, active, kind, period) values ('plan-y', 500, 815040, true, 'plan', 'year');
insert into credit_packs (id, credits, price_kzt, active, kind, valid_days) values ('top-100', 100, 24900, true, 'pack', 90);
update credit_packs set price_kzt = 24000 where id = 'top-100';
reset qz.actor; reset qz.note;
do $$ begin
  perform pg_temp.ok((select count(*) from credit_config_events where tbl = 'credit_packs' and actor = 'admin:test'
                       and note = 'draft grid 18.12') = 4, 'packs journal: 4 rows with actor and reason');
  perform pg_temp.ok((select old_row->>'price_kzt' from credit_config_events where op = 'UPDATE') = '24900'
                     and (select new_row->>'price_kzt' from credit_config_events where op = 'UPDATE') = '24000', 'journal keeps old and new');
  begin insert into credit_packs (id, credits, kind) values ('bad', 1, 'plan'); raise exception 'no';
  exception when check_violation then perform pg_temp.ok(true, 'plan without period refused'); end;
end $$;
update credit_settings set value = '20' where key = 'signup_bonus';
do $$ begin
  perform pg_temp.ok((select count(*) from credit_config_events where tbl = 'credit_settings' and row_key = 'signup_bonus') = 1, 'settings change journaled');
  begin delete from credit_config_events; raise exception 'no';
  exception when raise_exception then perform pg_temp.ok(sqlerrm like '%append-only%', 'journal is append-only'); end;
end $$;

-- legacy: b had 40 free + 10 held from v1 days
do $$ declare b uuid := '00000000-0000-0000-0000-00000000000b'; begin
  perform pg_temp.ok((select count(*) from credit_lots where user_id = b and source = 'legacy' and left_n = 40) = 1, 'v1 balance became one legacy lot');
  perform credits_question_settle('qL', 'failed');
  perform pg_temp.ok((select balance from credit_wallets where user_id = b) = 50
                     and (select left_n from credit_lots where user_id = b and source = 'return') = 10, 'release of a v1 hold comes back as a return lot');
end $$;

set role service_role;
do $$
declare a uuid := '00000000-0000-0000-0000-00000000000a'; r jsonb; err text; lid bigint;
begin
  begin insert into credit_packs (id, credits) values ('hack', 1000); err := null; exception when others then err := sqlerrm; end;
  perform pg_temp.ok(err like '%permission denied%', 'server cannot add a pack');
  begin update credit_settings set value = '0' where key = 'cost_block_brief'; err := null; exception when others then err := sqlerrm; end;
  perform pg_temp.ok(err like '%permission denied%', 'server cannot change a price');
  begin update credit_lots set left_n = 1000; err := null; exception when others then err := sqlerrm; end;
  perform pg_temp.ok(err like '%permission denied%', 'server cannot touch lots');
  perform pg_temp.ok((select count(*) from credit_packs) >= 3, 'server reads packs');
  -- bonus lot lives 30 days
  r := credits_grant(a, 20, 'bonus', 'signup', a::text, 'signup:'||a, 'system');
  perform pg_temp.ok((select expires_at from credit_lots where user_id = a and source = 'bonus') between now() + interval '29 days' and now() + interval '31 days', 'bonus lot: 30 days');
  -- top-up pack lot lives 90 days
  insert into payments_credits (id, user_id, provider, pack_id, credits, amount_kzt) values ('a0000000-0000-0000-0000-000000000001', a, 'test', 'top-100', 100, 24000);
  r := payment_mark_paid('a0000000-0000-0000-0000-000000000001', 'test', 't1', 24000);
  perform pg_temp.ok((select expires_at from credit_lots where user_id = a and source = 'pack') between now() + interval '89 days' and now() + interval '91 days'
                     and (select balance from credit_wallets where user_id = a) = 120, 'top-up lot: 90 days, balance 120');
  -- spend 25: bonus (sooner) first, then pack
  r := credits_spend(a, 'geolog_q', 'question', 'q25', 25, 'q25', 'site');
  perform pg_temp.ok((select left_n from credit_lots where user_id = a and source = 'bonus') = 0
                     and (select left_n from credit_lots where user_id = a and source = 'pack') = 95, 'spend: earliest expiry first');
  -- refund goes back into the same lots
  r := credits_refund((r->>'ledger_id')::bigint, 'test', 'site');
  perform pg_temp.ok((select left_n from credit_lots where user_id = a and source = 'bonus') = 20
                     and (select left_n from credit_lots where user_id = a and source = 'pack') = 100, 'refund: back into the same lots');
  -- monthly plan: subscription + month lot, plan credits are spent first
  insert into payments_credits (id, user_id, provider, pack_id, credits, amount_kzt) values ('a0000000-0000-0000-0000-000000000002', a, 'test', 'plan-m', 150, 29900);
  r := payment_mark_paid('a0000000-0000-0000-0000-000000000002', 'test', 't2', 29900);
  perform pg_temp.ok((select count(*) from credit_subscriptions where user_id = a and status = 'active' and pack_id = 'plan-m') = 1
                     and (r->>'balance')::int = 270
                     and (select expires_at from credit_lots where user_id = a and source = 'plan') = now() + interval '1 month', 'plan: subscription, 150 for one month');
  r := payment_mark_paid('a0000000-0000-0000-0000-000000000002', 'test', 't2', 29900);
  perform pg_temp.ok((r->>'repeat')::boolean and (select balance from credit_wallets where user_id = a) = 270, 'plan payment repeat: nothing twice');
  r := credits_block_open(a, 'M-44-30-1', true);
  perform pg_temp.ok((select left_n from credit_lots where user_id = a and source = 'bonus') = 19 and (select left_n from credit_lots where user_id = a and source = 'plan') = 150, 'sooner-burning lot first: bonus 30 d before plan month 31 d');
  -- hold from the plan, plan month ends while held, release burns the returned part at once
  r := credits_hold(a, 'geolog_q', 'question', 'qH', 30, 'q:qH', 'site');
  perform pg_temp.ok((select left_n from credit_lots where user_id = a and source = 'bonus') = 0 and (select left_n from credit_lots where user_id = a and source = 'plan') = 139, 'hold takes bonus 19 + plan 11');
end $$;
reset role;
update credit_lots set expires_at = now() - interval '1 second'
 where user_id = '00000000-0000-0000-0000-00000000000a' and source = 'plan';
do $$ declare a uuid := '00000000-0000-0000-0000-00000000000a'; begin
  perform credits_question_settle('qH', 'failed');
  perform pg_temp.ok((select left_n from credit_lots where user_id = a and source = 'plan') = 0
                     and (select count(*) from credit_ledger where user_id = a and kind = 'expire') = 2
                     and (select balance from credit_wallets where user_id = a) = 119 and (select left_n from credit_lots where user_id = a and source = 'bonus') = 19
                     and (select held from credit_wallets where user_id = a) = 0, 'release: 19 back to bonus, 11 back to the expired plan month and burned');
  perform pg_temp.ok(credits_expire() = 0, 'nothing left to burn');
  perform pg_temp.ok(pg_temp.inv(), 'invariant after expiry');
end $$;

-- renewal of the same monthly plan: no new grant before the next month starts, then the month comes
do $$ declare a uuid := '00000000-0000-0000-0000-00000000000a'; s credit_subscriptions; r jsonb; e integer; begin
  insert into payments_credits (id, user_id, provider, pack_id, credits, amount_kzt) values ('a0000000-0000-0000-0000-000000000003', a, 'test', 'plan-m', 150, 29900);
  r := payment_mark_paid('a0000000-0000-0000-0000-000000000003', 'test', 't3', 29900);
  select * into s from credit_subscriptions where user_id = a and status = 'active';
  perform pg_temp.ok(s.paid_until = s.started_at + interval '2 months' and s.next_grant_at = s.started_at + interval '1 month'
                     and (select balance from credit_wallets where user_id = a) = 119, 'renewal: paid 2 months, month 2 not yet granted');
  -- time passes: one month
  update credit_subscriptions set started_at = started_at - interval '1 month', paid_until = paid_until - interval '1 month',
                                  next_grant_at = next_grant_at - interval '1 month' where id = s.id;
  e := credits_expire();
  perform pg_temp.ok(e = 1 and (select balance from credit_wallets where user_id = a) = 269
                     and (select grants_done from credit_subscriptions where id = s.id) = 2, 'month 2 granted by the tick');
  e := credits_expire();
  perform pg_temp.ok(e = 0 and (select balance from credit_wallets where user_id = a) = 269, 'tick is idempotent');
end $$;

-- year plan: 12 paid months, credits month by month; switching from monthly ends the old plan
do $$ declare a uuid := '00000000-0000-0000-0000-00000000000a'; c uuid := '00000000-0000-0000-0000-00000000000c';
              s credit_subscriptions; r jsonb; begin
  insert into payments_credits (id, user_id, provider, pack_id, credits, amount_kzt) values ('c0000000-0000-0000-0000-000000000001', c, 'test', 'plan-y', 500, 815040);
  r := payment_mark_paid('c0000000-0000-0000-0000-000000000001', 'test', 'tc1', 815040);
  select * into s from credit_subscriptions where user_id = c;
  perform pg_temp.ok((r->>'balance')::int = 500 and s.paid_until = s.started_at + interval '12 months' and s.grants_done = 1, 'year plan: only month 1 granted');
  update credit_subscriptions set started_at = started_at - interval '1 month', paid_until = paid_until - interval '1 month',
                                  next_grant_at = next_grant_at - interval '1 month' where id = s.id;
  update credit_lots set expires_at = expires_at - interval '1 month' where user_id = c;
  perform credits_expire();
  perform pg_temp.ok((select balance from credit_wallets where user_id = c) = 500
                     and (select count(*) from credit_lots where user_id = c and left_n = 0) = 1
                     and (select grants_done from credit_subscriptions where id = s.id) = 2, 'month 1 burned, month 2 granted');
  -- 11 more months pass at once: months 3..12 granted, each older one burned, then the plan ends
  update credit_subscriptions set started_at = started_at - interval '11 months', paid_until = paid_until - interval '11 months',
                                  next_grant_at = next_grant_at - interval '11 months' where id = s.id;
  update credit_lots set expires_at = expires_at - interval '11 months' where user_id = c;
  perform credits_expire();
  perform pg_temp.ok((select grants_done from credit_subscriptions where id = s.id) = 12
                     and (select status from credit_subscriptions where id = s.id) = 'ended'
                     and (select count(*) from credit_ledger where user_id = c and kind = 'purchase') = 12, 'year: exactly 12 grants, then ended');
  -- a switches from monthly to yearly
  insert into payments_credits (id, user_id, provider, pack_id, credits, amount_kzt) values ('a0000000-0000-0000-0000-000000000004', a, 'test', 'plan-y', 500, 815040);
  r := payment_mark_paid('a0000000-0000-0000-0000-000000000004', 'test', 't4', 815040);
  perform pg_temp.ok((select count(*) from credit_subscriptions where user_id = a and status = 'active') = 1
                     and (select pack_id from credit_subscriptions where user_id = a and status = 'active') = 'plan-y'
                     and (select balance from credit_wallets where user_id = a) = 769, 'switch: old plan ended, its month kept, new 500 added');
  perform pg_temp.ok(pg_temp.inv(), 'invariant after plans');
end $$;

-- orders (CONVEYOR path) on lots: hold → capture → refund of capture returns into the lots of the hold
set role service_role;
do $$ declare d uuid := '00000000-0000-0000-0000-00000000000d'; o jsonb; r jsonb; begin
  r := credits_grant(d, 30, 'adjust', 'admin', 'x', 'adj-d', 'admin:test');
  o := report_order_create(d, array['M-44-30-(10e-5b-25)'], 'd-click');
  perform pg_temp.ok((o->>'charged')::int = 30 and (select left_n from credit_lots where user_id = d) = 0, 'order hold takes the adjust lot');
end $$;
reset role;
do $$ declare d uuid := '00000000-0000-0000-0000-00000000000d'; oid uuid; lid bigint; begin
  select id into oid from report_orders where user_id = d;
  perform credits_capture(oid);
  select id into lid from credit_ledger where user_id = d and kind = 'capture';
  perform credits_refund(lid, 'brief was wrong', 'admin:test');
  perform pg_temp.ok((select left_n from credit_lots where user_id = d) = 30 and (select balance from credit_wallets where user_id = d) = 30, 'refund of captured order: back into its lot');
  perform pg_temp.ok(pg_temp.inv(), 'invariant after orders');
end $$;

-- closed for the public
set role anon;
do $$ declare err text; begin
  begin perform count(*) from credit_lots; err := null; exception when others then err := sqlerrm; end;
  perform pg_temp.ok(err like '%permission denied%', 'anon: lots closed');
  begin perform count(*) from credit_config_events; err := null; exception when others then err := sqlerrm; end;
  perform pg_temp.ok(err like '%permission denied%', 'anon: journal closed');
end $$;
set role service_role;
do $$ declare err text; begin
  begin perform _credit_sub_tick('00000000-0000-0000-0000-00000000000a'); err := null; exception when others then err := sqlerrm; end;
  perform pg_temp.ok(err like '%permission denied%', 'server cannot call internals');
  begin perform count(*) from credit_config_events; err := null; exception when others then err := sqlerrm; end;
  perform pg_temp.ok(err like '%permission denied%', 'server does not read the config journal');
end $$;
reset role;
