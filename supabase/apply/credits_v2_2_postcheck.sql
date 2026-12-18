-- credits v2, STEP 3 (after both migrations 20261219000200 and 000300). Read-only, one result row. Expected: tables_missing empty; settings = 13;
-- balance_total and held_total = the precheck; lots_total = balance_total; lot_moves_ok = true; journal_triggers = 2; refresh_fn = 1;
-- server_writes_packs = false; server_writes_settings = false; definer_without_search_path = 0; anon_grants = 0.
select
  (select string_agg(t, ', ') from unnest(array['public.credit_lots','public.credit_lot_moves',
     'public.credit_subscriptions','public.credit_config_events']) t where to_regclass(t) is null)  as tables_missing,
  (select count(*) from public.credit_settings)                                                    as settings,
  (select coalesce(sum(balance), 0) from public.credit_wallets)                                    as balance_total,
  (select coalesce(sum(held), 0) from public.credit_wallets)                                       as held_total,
  (select coalesce(sum(left_n), 0) from public.credit_lots)                                        as lots_total,
  not exists (select 1 from public.credit_lots l
               where l.left_n <> (select coalesce(sum(n), 0) from public.credit_lot_moves m where m.lot_id = l.id)) as lot_moves_ok,
  (select count(*) from pg_trigger where tgname in ('credit_settings_journal','credit_packs_journal')) as journal_triggers,
  (select count(*) from pg_proc where proname = 'credits_refresh')                                  as refresh_fn,
  has_table_privilege('service_role', 'public.credit_packs', 'INSERT,UPDATE,DELETE')                as server_writes_packs,
  has_table_privilege('service_role', 'public.credit_settings', 'INSERT,UPDATE,DELETE')             as server_writes_settings,
  (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.prosecdef
      and (p.proname like 'credit%' or p.proname like '\_credit%' or p.proname = 'payment_mark_paid')
      and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%')) as definer_without_search_path,
  (select count(*) from information_schema.role_table_grants
    where table_schema = 'public' and grantee in ('anon', 'authenticated')
      and table_name in ('credit_lots','credit_lot_moves','credit_subscriptions','credit_config_events')) as anon_grants;
