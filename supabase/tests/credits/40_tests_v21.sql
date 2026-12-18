\set ON_ERROR_STOP 1
-- credits v2.1 bonus guard (20261219000400). Runs after 20_tests_v2 and 30_tests_refresh (signup_bonus = 20 there).
create or replace function pg_temp.ok(c boolean, msg text) returns void language plpgsql as $$
begin if not coalesce(c,false) then raise exception 'FAIL: %', msg; end if; raise notice 'ok  %', msg; end $$;
create or replace function pg_temp.u(i int) returns uuid language sql as $$ select ('f0000000-0000-0000-0000-' || lpad(i::text, 12, '0'))::uuid $$;
insert into marketplace_accounts select pg_temp.u(i) from generate_series(1, 9) i;

-- e-mail normalization
select pg_temp.ok(credit_email_norm(' Ivan.Petrov+farm7@GoogleMail.com ') = 'ivanpetrov@gmail.com', 'gmail: dots, +tag, googlemail folded');
select pg_temp.ok(credit_email_norm('a.b+x@Mail.ru') = 'a.b@mail.ru', 'other domains: +tag dropped, dots kept');
select pg_temp.ok(credit_email_norm('nope') is null and credit_email_norm(null) is null, 'not an e-mail → null');

-- one bonus per e-mail / device / IP (bonus_ip_per_day = 3), called as the site server
set role service_role;
select credits_signup_bonus(pg_temp.u(1), 'ivan.petrov@gmail.com', 'D1', 'I1') as b1 \gset
select credits_signup_bonus(pg_temp.u(1), 'ivan.petrov@gmail.com', 'D1', 'I1') as b1r \gset
select credits_signup_bonus(pg_temp.u(2), 'IvanPetrov+2@gmail.com', 'D2', 'I1') as b2 \gset
select credits_signup_bonus(pg_temp.u(3), 'other@mail.ru', 'D1', 'I1') as b3 \gset
select credits_signup_bonus(pg_temp.u(4), 'four@mail.ru', 'D4', 'I1') as b4 \gset
select credits_signup_bonus(pg_temp.u(5), 'five@mail.ru', 'D5', 'I1') as b5 \gset
select credits_signup_bonus(pg_temp.u(6), 'six@mail.ru', 'D6', 'I1') as b6 \gset
select credits_signup_bonus(pg_temp.u(7), 'seven@mail.ru', 'D7', 'I7') as b7 \gset
reset role;
select pg_temp.ok((:'b1')::jsonb->>'outcome' = 'granted' and (select balance from credit_wallets where user_id = pg_temp.u(1)) = 20
                  and (select count(*) from credit_lots where user_id = pg_temp.u(1) and source = 'bonus') = 1, 'first account: bonus 20 in a bonus lot');
select pg_temp.ok((:'b1r')::jsonb->>'repeat' = 'true'
                  and (select count(*) from credit_ledger where user_id = pg_temp.u(1)) = 1, 'second visit: nothing new');
select pg_temp.ok((:'b2')::jsonb->>'outcome' = 'email_used' and coalesce((select balance from credit_wallets where user_id = pg_temp.u(2)), 0) = 0,
                  'same Gmail with dots/+tag: refused');
select pg_temp.ok((:'b3')::jsonb->>'outcome' = 'device_used', 'same device, other e-mail: refused');
select pg_temp.ok((:'b4')::jsonb->>'outcome' = 'granted' and (:'b5')::jsonb->>'outcome' = 'granted', 'same IP: 2nd and 3rd bonus granted');
select pg_temp.ok((:'b6')::jsonb->>'outcome' = 'ip_limit', 'same IP: 4th bonus in 24 h refused');
select pg_temp.ok((:'b7')::jsonb->>'outcome' = 'granted', 'other IP, fresh e-mail and device: granted');
update credit_bonus_claims set at = at - interval '25 hours' where ip_hash = 'I1';
set role service_role;
select credits_signup_bonus(pg_temp.u(8), 'eight@mail.ru', 'D8', 'I1') as b8 \gset
reset role;
select pg_temp.ok((:'b8')::jsonb->>'outcome' = 'granted', 'same IP after 24 h: granted again');

-- a bonus given before v2.1 (direct grant) counts as used for its e-mail
select credits_grant(pg_temp.u(9), 20, 'bonus', 'signup', pg_temp.u(9)::text, 'signup:' || pg_temp.u(9), 'system');
set role service_role;
select credits_signup_bonus(pg_temp.u(9), 'nine@mail.ru', 'D9', 'I9') as b9 \gset
reset role;
select pg_temp.ok((:'b9')::jsonb->>'outcome' = 'legacy' and (select balance from credit_wallets where user_id = pg_temp.u(9)) = 20,
                  'old bonus recorded as legacy, not doubled');
insert into marketplace_accounts values ('f0000000-0000-0000-0000-000000000010');
set role service_role;
select credits_signup_bonus('f0000000-0000-0000-0000-000000000010', 'Nine+again@mail.ru', 'D10', 'I10') as b10 \gset
reset role;
select pg_temp.ok((:'b10')::jsonb->>'outcome' = 'email_used', 'legacy e-mail blocks a new account');

-- legacy claims keep the time of the old bonus (ПРАВКА ПОРЯДОЧКИ dfde009df7): (a) 3 legacy older than 24 h on one IP
-- do not block a newcomer and do not look like a farm; (b) a legacy younger than 24 h counts
insert into marketplace_accounts select ('f1000000-0000-0000-0000-' || lpad(i::text, 12, '0'))::uuid from generate_series(1, 9) i;
select credits_grant(('f1000000-0000-0000-0000-' || lpad(i::text, 12, '0'))::uuid, 20, 'bonus', 'signup', 'old' || i,
                     'signup:f1000000-0000-0000-0000-' || lpad(i::text, 12, '0'), 'system') is not null
  from generate_series(1, 7) i;
alter table credit_ledger disable trigger credit_ledger_no_update;          -- test only: the bonus was given 3 days ago
update credit_ledger set at = now() - interval '3 days'
 where idem_key in (select 'signup:f1000000-0000-0000-0000-' || lpad(i::text, 12, '0') from generate_series(1, 3) i);
alter table credit_ledger enable trigger credit_ledger_no_update;
set role service_role;
select credits_signup_bonus(('f1000000-0000-0000-0000-' || lpad(i::text, 12, '0'))::uuid, 'old' || i || '@mail.ru', 'OD' || i, 'IOLD')->>'outcome'
  from generate_series(1, 3) i;
select credits_signup_bonus('f1000000-0000-0000-0000-000000000008', 'new8@mail.ru', 'ND8', 'IOLD') as l8 \gset
reset role;
select pg_temp.ok((select count(*) from credit_bonus_claims where ip_hash = 'IOLD' and outcome = 'legacy' and at < now() - interval '2 days') = 3,
                  'legacy claims keep the old bonus time');
select pg_temp.ok((:'l8')::jsonb->>'outcome' = 'granted', '(a) 3 old legacy on one IP: newcomer still granted');
set role service_role;
select pg_temp.ok(not exists (select 1 from credits_farm_watch(24, 3) where grp = 'ip' and grp_key = 'IOLD'), '(a) sensor quiet on old legacy');
select credits_signup_bonus(('f1000000-0000-0000-0000-' || lpad(i::text, 12, '0'))::uuid, 'young' || i || '@mail.ru', 'YD' || i, 'IYNG')->>'outcome'
  from generate_series(4, 6) i;
select credits_signup_bonus('f1000000-0000-0000-0000-000000000009', 'new9@mail.ru', 'ND9', 'IYNG') as l9 \gset
reset role;
select pg_temp.ok((:'l9')::jsonb->>'outcome' = 'ip_limit', '(b) 3 fresh legacy on one IP: count toward the limit');

-- bonus pays only for block_open / geolog_q
do $$ declare u uuid := pg_temp.u(1); r jsonb; begin
  -- (release returns void)
  r := credits_hold(u, 'block_brief', 'order', 'o-bonus', 10, 'h-bonus', 'site');
  perform pg_temp.ok(r->>'ok' = 'false' and (r->>'bonus_only')::int = 20, 'brief with bonus only: no_credits, bonus_only 20');
  r := credits_spend(u, 'block_open', 'block', 'B1', 1, 's-b1', 'site');
  perform pg_temp.ok(r->>'ok' = 'true' and (r->>'balance')::int = 19, 'block open paid by bonus');
  r := credits_hold(u, 'geolog_q', 'question', 'q-b', 3, 'q-b', 'site');
  perform pg_temp.ok(r->>'ok' = 'true', 'geologist question paid by bonus');
  perform credits_grant(u, 15, 'adjust', 'admin', 'paid', 'paid-15', 'admin:test');
  r := credits_hold(u, 'block_brief', 'order', 'o-16', 16, 'h-16', 'site');
  perform pg_temp.ok(r->>'ok' = 'false' and (r->>'need')::int = 16, 'brief 16 with 15 paid + 16 bonus: refused');
  r := credits_hold(u, 'block_brief', 'order', '0f000000-0000-0000-0000-000000000015', 15, 'h-15', 'site');
  perform pg_temp.ok(r->>'ok' = 'true'
                     and (select left_n from credit_lots where user_id = u and source = 'bonus') = 16
                     and (select left_n from credit_lots where user_id = u and source = 'adjust') = 0, 'brief 15: paid lot only, bonus untouched');
  perform credits_release('0f000000-0000-0000-0000-000000000015', 'test');
  perform pg_temp.ok((select left_n from credit_lots where user_id = u and source = 'adjust') = 15, 'release returns to the paid lot');
  r := credits_spend(u, 'block_brief', 'order', 'x', 1, 's-x', 'site');
  perform pg_temp.ok((select left_n from credit_lots where user_id = u and source = 'bonus') = 16, 'spend for a brief action skips bonus');
end $$;
-- report_order_create: a brief is never paid by bonus
do $$ declare r jsonb; begin
  r := report_order_create(pg_temp.u(4), array['M-44-30-(10e-5b-25)'], 'bonus-order');
  perform pg_temp.ok(r->>'ok' = 'false' and r->>'error' = 'no_credits' and (r->>'bonus_only')::int = 20, 'order with bonus only: no order, no_credits');
  perform pg_temp.ok(not exists (select 1 from report_orders where user_id = pg_temp.u(4)), 'no order row');
end $$;
-- the admin (no action) can still take bonus lots
select credits_spend(pg_temp.u(5), null, 'admin', 'zero', 5, 'fix-5', 'admin:test') as adj \gset
select pg_temp.ok((:'adj')::jsonb->>'ok' = 'true'
                  and (select left_n from credit_lots where user_id = pg_temp.u(5) and source = 'bonus') = 15, 'spend without action (admin) takes from the bonus lot');

-- farm sensor
set role service_role;
select pg_temp.ok((select accounts from credits_farm_watch(48, 3) where grp = 'ip' and grp_key = 'I1') = 7
                  and (select refused from credits_farm_watch(48, 3) where grp = 'ip' and grp_key = 'I1') = 3, 'sensor: IP I1 — 7 accounts, 3 refused (e-mail, device, IP limit)');
select pg_temp.ok((select accounts from credits_farm_watch(48, 2) where grp = 'device' and grp_key = 'D1') = 2, 'sensor: device D1 — 2 accounts');
select pg_temp.ok(not exists (select 1 from credits_farm_watch(48, 3) where grp = 'device'), 'sensor: below the threshold is quiet');
do $$ declare err text; begin
  begin perform count(*) from credit_bonus_claims; err := null; exception when others then err := sqlerrm; end;
  perform pg_temp.ok(err like '%permission denied%', 'server cannot read claims directly');
  begin perform _credit_spendable(pg_temp.u(1), 'x'); err := null; exception when others then err := sqlerrm; end;
  perform pg_temp.ok(err like '%permission denied%', 'server cannot call internals');
end $$;
reset role;
set role anon;
do $$ declare err text; begin
  begin perform credits_signup_bonus(pg_temp.u(1), 'a@b.c', 'x', 'y'); err := null; exception when others then err := sqlerrm; end;
  perform pg_temp.ok(err like '%permission denied%', 'anon cannot claim a bonus');
  begin perform credits_farm_watch(); err := null; exception when others then err := sqlerrm; end;
  perform pg_temp.ok(err like '%permission denied%', 'anon cannot read the sensor');
end $$;
reset role;
select pg_temp.ok((select count(*) from credit_config_events where tbl = 'credit_settings' and row_key in ('bonus_actions', 'bonus_ip_per_day')
                   and actor = 'migration 20261219000400') = 2, 'v2.1 settings are in the journal');
select pg_temp.ok(not exists (
    select 1 from credit_wallets w
     where w.balance <> coalesce((select sum(left_n) from credit_lots l where l.user_id = w.user_id), 0)
        or w.balance <> coalesce((select sum(d_balance) from credit_ledger g where g.user_id = w.user_id), 0))
  and not exists (select 1 from credit_lots l where l.left_n <> (select coalesce(sum(n), 0) from credit_lot_moves m where m.lot_id = l.id)),
  'invariant: wallets = lots = ledger');
