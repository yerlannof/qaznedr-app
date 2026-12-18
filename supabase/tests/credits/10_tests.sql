\set ON_ERROR_STOP 1
create or replace function pg_temp.ok(c boolean, msg text) returns void language plpgsql as $$
begin if not coalesce(c,false) then raise exception 'FAIL: %', msg; end if; raise notice 'ok  %', msg; end $$;
set role service_role;
do $$
declare a uuid := '00000000-0000-0000-0000-00000000000a'; b uuid := '00000000-0000-0000-0000-00000000000b';
        r jsonb; r2 jsonb; o jsonb; q jsonb; lid bigint; bal int; err text;
begin
  -- grant + idempotency
  r := credits_grant(a, 100, 'bonus', 'signup', a::text, 'signup:'||a, 'system');
  r2 := credits_grant(a, 100, 'bonus', 'signup', a::text, 'signup:'||a, 'system');
  perform pg_temp.ok((r->>'balance')::int = 100 and (r2->>'repeat')::boolean and (r2->>'balance')::int = 100, 'bonus once, repeat no-op');
  begin perform credits_grant(b, 5, 'bonus', 'signup', b::text, 'signup:'||a, 'system'); err := null;
  exception when others then err := sqlerrm; end;
  perform pg_temp.ok(err like '%another user%', 'idem of other user refused');
  -- block open: charge, repeat free, empty free
  r := credits_block_open(a, 'M-44-30-1', true);
  perform pg_temp.ok((r->>'charged')::int = 1 and (r->>'balance')::int = 99, 'open block charges 1');
  r := credits_block_open(a, 'M-44-30-1', true);
  perform pg_temp.ok((r->>'charged')::int = 0 and r->>'free' = 'repeat', 'repeat open free');
  r := credits_block_open(a, 'M-44-30-2', false);
  perform pg_temp.ok((r->>'charged')::int = 0 and r->>'free' = 'empty', 'empty block free');
  -- refund of open → next open charges again
  select id into lid from credit_ledger where user_id = a and kind = 'spend' order by id desc limit 1;
  r := credits_refund(lid, 'server 500 after charge', 'site');
  r2 := credits_refund(lid, 'again', 'site');
  perform pg_temp.ok((r->>'balance')::int = 100 and (r2->>'repeat')::boolean, 'refund once, back to 100');
  r := credits_block_open(a, 'M-44-30-1', true);
  perform pg_temp.ok((r->>'charged')::int = 1, 'refunded open is not a free repeat');
  -- real block code format (with parentheses)
  r := credits_block_open(a, 'M-44-30-(10e-5b-25)', true);
  perform pg_temp.ok((r->>'charged')::int = 1, 'real block code with parentheses accepted');
  r := credits_refund((r->>'ledger_id')::bigint, 'test', 'site');
  -- server cannot touch wallets or the ledger directly
  begin update credit_wallets set balance = 1000000 where user_id = a; err := null; exception when others then err := sqlerrm; end;
  perform pg_temp.ok(err like '%permission denied%', 'service_role cannot update wallet directly');
  begin insert into credit_ledger (user_id, kind, d_balance, idem_key, balance_after, held_after, actor)
        values (a, 'bonus', 999, 'x', 0, 0, 'x'); err := null; exception when others then err := sqlerrm; end;
  perform pg_temp.ok(err like '%permission denied%', 'service_role cannot insert ledger directly');
  -- no credits
  r := credits_block_open(b, 'M-44-30-1', true);
  perform pg_temp.ok(r->>'error' = 'no_credits' and (select count(*) from credit_ledger where user_id = b) = 0, 'no credits: nothing written');
  -- order: create + hold, idempotent
  o := report_order_create(a, array['M-44-30-(10e-5b-25)','M-44-30-(10e-5b-24)'], 'click-1');
  perform pg_temp.ok((o->>'charged')::int = 60 and (o->>'balance')::int = 39, 'order 2 blocks holds 60');
  r := report_order_create(a, array['M-44-30-(10e-5b-25)','M-44-30-(10e-5b-24)'], 'click-1');
  perform pg_temp.ok((r->>'repeat')::boolean and r->>'order_id' = o->>'order_id' and (select count(*) from report_orders) = 1, 'order repeat: same id, one row');
  perform pg_temp.ok((select held from credit_wallets where user_id = a) = 60, 'held 60');
  r := report_order_create(a, array['M-44-30-1'], 'click-bad');
  perform pg_temp.ok(r->>'error' = 'bad_block_code' and (select count(*) from report_orders) = 1, 'bad block code: answer, no order');
  -- no credits → no order
  r := report_order_create(b, array['M-44-30-(10e-5b-25)'], 'click-b');
  perform pg_temp.ok(r->>'error' = 'no_credits' and (select count(*) from report_orders where user_id = b) = 0, 'no credits: no order row');
  -- capture/release are not for service_role
  begin perform credits_capture((o->>'order_id')::uuid); err := null; exception when others then err := sqlerrm; end;
  perform pg_temp.ok(err like '%permission denied%', 'service_role cannot capture directly');
end $$;
reset role;
-- CONVEYOR side (owner): capture, repeat, release-after-capture refused
do $$
declare a uuid := '00000000-0000-0000-0000-00000000000a'; oid uuid; err text;
begin
  select id into oid from report_orders limit 1;
  perform credits_capture(oid); perform credits_capture(oid);
  perform pg_temp.ok((select held from credit_wallets where user_id = a) = 0 and (select balance from credit_wallets where user_id = a) = 39
                     and (select count(*) from credit_ledger where kind = 'capture') = 1, 'capture once, held 0, balance 39');
  begin perform credits_release(oid, 'late'); err := null; exception when others then err := sqlerrm; end;
  perform pg_temp.ok(err like '%already capture%', 'release after capture refused');
end $$;
set role service_role;
do $$
declare a uuid := '00000000-0000-0000-0000-00000000000a'; o jsonb; err text; r jsonb;
begin
  o := report_order_create(a, array['L-43-1-(10a-5a-1)'], 'click-2');
  reset role;
  perform credits_release((o->>'order_id')::uuid, 'stop gate'); perform credits_release((o->>'order_id')::uuid, 'stop gate');
  perform pg_temp.ok((select balance from credit_wallets where user_id = a) = 39 and (select held from credit_wallets where user_id = a) = 0, 'release returns 30, once');
  begin perform credits_capture((o->>'order_id')::uuid); err := null; exception when others then err := sqlerrm; end;
  perform pg_temp.ok(err like '%already release%', 'capture after release refused');
  -- geologist question: not_found → released by default setting
  r := credits_hold(a, 'geolog_q', 'question', 'q1', 3, 'q:q1', 'site');
  r := credits_question_settle('q1', 'not_found');
  perform pg_temp.ok((select balance from credit_wallets where user_id = a) = 39, 'not_found: free by setting');
  r := credits_hold(a, 'geolog_q', 'question', 'q2', 3, 'q:q2', 'site');
  r := credits_question_settle('q2', 'answered', 0.012);
  perform pg_temp.ok((select balance from credit_wallets where user_id = a) = 36, 'answered: charged 3');
  -- payment: mark paid once, amount check
  insert into credit_packs (id, credits, price_kzt, active) values ('p100', 100, 10000, true);
  insert into payments_credits (id, user_id, provider, pack_id, credits, amount_kzt)
    values ('11111111-1111-1111-1111-111111111111', a, 'test', 'p100', 100, 10000);
  begin perform payment_mark_paid('11111111-1111-1111-1111-111111111111', 'test', 'tx1', 9999); err := null;
  exception when others then err := sqlerrm; end;
  perform pg_temp.ok(err like '%amount%', 'wrong amount refused');
  r := payment_mark_paid('11111111-1111-1111-1111-111111111111', 'test', 'tx1', 10000);
  r := payment_mark_paid('11111111-1111-1111-1111-111111111111', 'test', 'tx1', 10000);
  perform pg_temp.ok((select balance from credit_wallets where user_id = a) = 136 and (r->>'repeat')::boolean, 'paid once: +100');
  -- ttl
  update credit_settings set value = '30' where key = 'credits_ttl_days';
  insert into payments_credits (id, user_id, provider, pack_id, credits, amount_kzt)
    values ('22222222-2222-2222-2222-222222222222', a, 'test', 'p100', 100, 10000);
  r := payment_mark_paid('22222222-2222-2222-2222-222222222222', 'test', 'tx2', 10000);
  perform pg_temp.ok((select expires_at from credit_wallets where user_id = a) > now() + interval '29 days', 'ttl sets expires_at');
  update credit_wallets set expires_at = now() - interval '1 day' where user_id = a;
  perform pg_temp.ok(credits_expire() = 1, 'expire: one wallet');
  perform pg_temp.ok((select balance from credit_wallets where user_id = a) = 0 and credits_expire() = 0, 'expire burns balance, once');
  -- append-only
  begin update credit_ledger set d_balance = 0 where id = 1; err := null; exception when others then err := sqlerrm; end;
  perform pg_temp.ok(err like '%append-only%', 'ledger update refused');
  begin delete from credit_ledger where id = 1; err := null; exception when others then err := sqlerrm; end;
  perform pg_temp.ok(err like '%append-only%', 'ledger delete refused');
  -- ledger sums == wallet
  perform pg_temp.ok((select sum(d_balance) from credit_ledger where user_id = a) = (select balance from credit_wallets where user_id = a)
                 and (select sum(d_held) from credit_ledger where user_id = a) = (select held from credit_wallets where user_id = a), 'ledger sums = wallet');
end $$;
-- anon/authenticated see nothing and can call nothing
set role anon;
do $$ declare err text; begin
  begin perform count(*) from credit_ledger; err := null; exception when others then err := sqlerrm; end;
  perform pg_temp.ok(err like '%permission denied%', 'anon: ledger closed');
  begin perform credits_grant('00000000-0000-0000-0000-00000000000a', 1000, 'bonus', 'admin', 'x', 'hack', 'anon'); err := null;
  exception when others then err := sqlerrm; end;
  perform pg_temp.ok(err like '%permission denied%', 'anon: grant closed');
end $$;
set role authenticated;
do $$ declare err text; begin
  begin perform report_order_create('00000000-0000-0000-0000-00000000000a', array['M-44-30-(10e-5b-25)'], 'h'); err := null;
  exception when others then err := sqlerrm; end;
  perform pg_temp.ok(err like '%permission denied%', 'authenticated: order closed');
  begin perform count(*) from credit_wallets; err := null; exception when others then err := sqlerrm; end;
  perform pg_temp.ok(err like '%permission denied%', 'authenticated: wallets closed');
end $$;
reset role;
