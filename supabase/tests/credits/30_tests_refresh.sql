\set ON_ERROR_STOP 1
-- credits_refresh (20261219000300): the cabinet and the plugin read a fresh wallet. Runs after 20_tests_v2.sql.
create or replace function pg_temp.ok(c boolean, msg text) returns void language plpgsql as $$
begin if not coalesce(c,false) then raise exception 'FAIL: %', msg; end if; raise notice 'ok  %', msg; end $$;
insert into marketplace_accounts values ('00000000-0000-0000-0000-00000000000e');

-- e: a bonus lot that expired while nobody touched the wallet; then a year plan whose month 2 fell due
do $$ declare e uuid := '00000000-0000-0000-0000-00000000000e'; begin
  perform credits_grant(e, 20, 'bonus', 'signup', e::text, 'signup:' || e, 'system');
  update credit_lots set expires_at = now() - interval '1 second' where user_id = e and source = 'bonus';
  perform pg_temp.ok((select balance from credit_wallets where user_id = e) = 20, 'stale: the wallet still shows 20 burned credits');
end $$;
set role service_role;
select credits_refresh('00000000-0000-0000-0000-00000000000e') as r1 \gset
reset role;
do $$ declare e uuid := '00000000-0000-0000-0000-00000000000e'; begin
  perform pg_temp.ok((select balance from credit_wallets where user_id = e) = 0
                     and (select count(*) from credit_ledger where user_id = e and kind = 'expire') = 1, 'refresh (as server): bonus burned, one expire row');
end $$;
select pg_temp.ok(:'r1'::jsonb = '{"balance": 0, "held": 0}'::jsonb, 'refresh returns the fresh wallet');
set role service_role;
select credits_refresh('00000000-0000-0000-0000-00000000000e') as r2 \gset
reset role;
select pg_temp.ok((select count(*) from credit_ledger where user_id = '00000000-0000-0000-0000-00000000000e') = 2, 'refresh twice: nothing new');

do $$ declare e uuid := '00000000-0000-0000-0000-00000000000e'; s credit_subscriptions; begin
  insert into payments_credits (id, user_id, provider, pack_id, credits, amount_kzt) values ('e0000000-0000-0000-0000-000000000001', e, 'test', 'plan-y', 500, 815040);
  perform payment_mark_paid('e0000000-0000-0000-0000-000000000001', 'test', 'te1', 815040);
  select * into s from credit_subscriptions where user_id = e and status = 'active';
  update credit_subscriptions set started_at = started_at - interval '1 month', paid_until = paid_until - interval '1 month',
                                  next_grant_at = next_grant_at - interval '1 month' where id = s.id;
  update credit_lots set expires_at = expires_at - interval '1 month' where user_id = e and source = 'plan';
  perform pg_temp.ok((select balance from credit_wallets where user_id = e) = 500, 'stale: month 1 shown, month 2 not granted yet');
end $$;
set role service_role;
select credits_refresh('00000000-0000-0000-0000-00000000000e') as r3 \gset
reset role;
do $$ declare e uuid := '00000000-0000-0000-0000-00000000000e'; begin
  perform pg_temp.ok((select balance from credit_wallets where user_id = e) = 500
                     and (select grants_done from credit_subscriptions where user_id = e and status = 'active') = 2
                     and (select count(*) from credit_lots where user_id = e and source = 'plan' and left_n = 500 and expires_at > now()) = 1,
                     'refresh: month 1 burned, month 2 granted and live');
end $$;

-- who may call it
set role anon;
do $$ declare err text; begin
  begin perform credits_refresh('00000000-0000-0000-0000-00000000000e'); err := null; exception when others then err := sqlerrm; end;
  perform pg_temp.ok(err like '%permission denied%', 'anon cannot refresh');
end $$;
reset role;
set role authenticated;
do $$ declare err text; begin
  begin perform credits_refresh('00000000-0000-0000-0000-00000000000e'); err := null; exception when others then err := sqlerrm; end;
  perform pg_temp.ok(err like '%permission denied%', 'authenticated cannot refresh');
end $$;
reset role;
select pg_temp.ok((select count(*) from pg_proc where proname = 'credits_refresh' and prosecdef
                   and exists (select 1 from unnest(proconfig) c where c like 'search_path=%')) = 1, 'refresh: definer with search_path');
