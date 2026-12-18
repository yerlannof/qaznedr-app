-- credits v2.1, STEP 3 after 20261219000400. Read-only, one row. Expected: claims_table = true; claims_rows = 0;
-- settings = 15; bonus_actions = ["block_open", "geolog_q"]; bonus_ip_per_day = 3; settings_journaled = 2;
-- balance_total and bonus_left = the precheck; new_functions = 5; definer_without_search_path = 0;
-- anon_can_claim = false; server_reads_claims = false.
select
  (to_regclass('public.credit_bonus_claims') is not null)                                as claims_table,
  (select count(*) from public.credit_bonus_claims)                                      as claims_rows,
  (select count(*) from public.credit_settings)                                          as settings,
  (select value::text from public.credit_settings where key = 'bonus_actions')           as bonus_actions,
  (select value::text from public.credit_settings where key = 'bonus_ip_per_day')        as bonus_ip_per_day,
  (select count(*) from public.credit_config_events
    where row_key in ('bonus_actions', 'bonus_ip_per_day'))                              as settings_journaled,
  (select coalesce(sum(balance), 0) from public.credit_wallets)                          as balance_total,
  (select coalesce(sum(left_n), 0) from public.credit_lots where source = 'bonus')       as bonus_left,
  (select count(*) from pg_proc where proname in ('credit_email_norm', '_credit_bonus_ok', '_credit_spendable',
     'credits_signup_bonus', 'credits_farm_watch'))                                      as new_functions,
  (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.prosecdef
      and (p.proname like 'credit%' or p.proname like '\_credit%' or p.proname in ('payment_mark_paid', 'report_order_create'))
      and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%')) as definer_without_search_path,
  has_function_privilege('anon', 'public.credits_signup_bonus(uuid, text, text, text)', 'EXECUTE') as anon_can_claim,
  has_table_privilege('service_role', 'public.credit_bonus_claims', 'SELECT')            as server_reads_claims;
