-- STEP 3 of the credits v1 apply (ПОРЯДОЧЕК ВЫДАНО 18.12, condition 3). Read-only. Run AFTER the three migrations;
-- copy the one result row into the paper. Expected: tables_missing empty, settings 9, packs 0, wallets 0, ledger 0,
-- orders 0, bucket 1 (private), ext_user_id_set 0, ext_installs_rows = the number from the precheck.
with t(name) as (values
  ('public.credit_settings'), ('public.credit_packs'), ('public.credit_wallets'), ('public.credit_ledger'),
  ('public.payments_credits'), ('public.report_orders'), ('public.report_order_events'), ('public.report_opens'),
  ('public.report_review_settings'), ('public.report_review_settings_events'))
select
  (select string_agg(name, ', ') from t where to_regclass(name) is null)                    as tables_missing,
  (select count(*) from public.credit_settings)                                             as settings,
  (select count(*) from public.credit_packs)                                                as packs,
  (select count(*) from public.credit_wallets)                                              as wallets,
  (select count(*) from public.credit_ledger)                                               as ledger,
  (select count(*) from public.report_orders)                                               as orders,
  (select count(*) from storage.buckets where id = 'report-files' and not public)           as bucket_private,
  (select count(*) from public.ext_installs where user_id is not null)                      as ext_user_id_set,
  (select count(*) from public.ext_installs)                                                as ext_installs_rows,
  (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.prosecdef
      and (p.proname like 'credit%' or p.proname like '\_credit%' or p.proname like 'report%' or p.proname = 'payment_mark_paid')
      and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%')) as definer_without_search_path,
  (select count(*) from information_schema.role_table_grants
    where table_schema = 'public' and grantee in ('anon', 'authenticated')
      and table_name in (select split_part(name, '.', 2) from t))                            as anon_grants;
