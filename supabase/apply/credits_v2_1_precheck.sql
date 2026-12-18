-- credits v2, STEP 1 (before the migration). Read-only, one result row. Go on only if verdict = 'READY':
-- v1 is in place (and passed its postcheck), v2 is not there yet, and no v1 wallet has a lifetime (a legacy lot takes
-- wallet.expires_at: with 0 here nothing burns after v2; > 0 → STOP, paper to ПОРЯДОЧЕК — ВЫДАНО 17a506d50d п.2).
select
  (to_regclass('public.credit_ledger') is not null)                                                as v1_present,
  (select string_agg(t, ', ') from unnest(array['public.credit_lots','public.credit_lot_moves',
     'public.credit_subscriptions','public.credit_config_events']) t where to_regclass(t) is not null) as v2_tables_present,
  (select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'credit_packs'
      and column_name in ('kind','valid_days','period'))                                           as v2_pack_columns,
  (select count(*) from public.credit_wallets where balance > 0)                                   as wallets_with_balance,
  (select coalesce(sum(balance), 0) from public.credit_wallets)                                    as balance_total,
  (select coalesce(sum(held), 0) from public.credit_wallets)                                       as held_total,
  (select count(*) from public.credit_packs)                                                       as packs,
  (select count(*) from public.credit_wallets where expires_at is not null)                          as wallets_with_expiry,
  case when to_regclass('public.credit_ledger') is not null and to_regclass('public.credit_lots') is null
        and (select count(*) from information_schema.columns where table_schema = 'public'
              and table_name = 'credit_packs' and column_name in ('kind','valid_days','period')) = 0
        and not exists (select 1 from public.credit_wallets where expires_at is not null)
       then 'READY' else 'STOP' end                                                                 as verdict;
