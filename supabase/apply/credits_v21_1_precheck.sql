-- credits v2.1 (bonus guard), STEP 1 before 20261219000400. Read-only, one row. Go on only if verdict = 'READY':
-- v2 (000200 + 000300) is in place and v2.1 is not there yet. Remember balance_total and bonus_left.
select
  (to_regclass('public.credit_lots') is not null)                                       as v2_present,
  exists (select 1 from pg_proc where proname = 'credits_refresh')                       as refresh_present,
  (to_regclass('public.credit_bonus_claims') is not null)                                as v21_present,
  (select coalesce(sum(balance), 0) from public.credit_wallets)                          as balance_total,
  (select coalesce(sum(left_n), 0) from public.credit_lots where source = 'bonus')       as bonus_left,
  (select count(*) from public.credit_ledger where idem_key like 'signup:%')             as signup_bonuses,
  case when to_regclass('public.credit_lots') is not null
        and exists (select 1 from pg_proc where proname = 'credits_refresh')
        and to_regclass('public.credit_bonus_claims') is null
       then 'READY' else 'STOP' end                                                       as verdict;
