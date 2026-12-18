-- STEP 1 of the credits v1 apply (ПОРЯДОЧЕК ВЫДАНО 18.12, condition 1). Read-only. Run in the Supabase SQL editor
-- BEFORE the first migration; copy the one result row into the paper. Go on only if verdict = 'EMPTY'.
-- Any table already there = stop: "create table if not exists" would skip it silently and the alters would change it.
with t(name) as (values
  ('public.credit_settings'), ('public.credit_packs'), ('public.credit_wallets'), ('public.credit_ledger'),
  ('public.payments_credits'), ('public.report_orders'), ('public.report_order_events'), ('public.report_opens'),
  ('public.report_review_settings'), ('public.report_review_settings_events'))
select
  (select string_agg(name, ', ') from t where to_regclass(name) is not null)                       as tables_present,
  (select count(*) from storage.buckets where id = 'report-files')                                 as bucket_report_files,
  (select count(*) from information_schema.columns
    where table_schema = 'public' and table_name = 'ext_installs' and column_name = 'user_id')      as ext_user_id_col,
  (select count(*) from public.ext_installs)                                                       as ext_installs_rows,
  (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and (p.proname like 'credit%' or p.proname like '\_credit%'
       or p.proname like 'report\_order%' or p.proname like 'report\_repeat%' or p.proname = 'payment_mark_paid')) as funcs_present,
  case when (select count(*) from t where to_regclass(name) is not null) = 0
        and (select count(*) from storage.buckets where id = 'report-files') = 0
        and (select count(*) from information_schema.columns where table_schema = 'public'
              and table_name = 'ext_installs' and column_name = 'user_id') = 0
       then 'EMPTY' else 'STOP' end                                                                as verdict;
