-- ROLLBACK of credits v1 + report orders (SITE 18.12). NOT a migration: run by hand only on the word of ПОРЯДОЧЕК/TASKS.
-- Undoes, in reverse order: 20261219000100_credits_report_orders.sql, 20261219000000_credits_v1.sql,
-- 20261218235900_report_orders.sql (CONVEYOR). Safe only while no real money went through: the ledger and payments
-- are dropped whole. Guard below refuses if any purchase is in the ledger.
-- Checked on a throwaway Postgres 16: schema after apply + rollback == schema before (pg_dump -s, diff empty).
begin;

do $$ begin
  if to_regclass('public.credit_ledger') is not null
     and exists (select 1 from public.credit_ledger where kind = 'purchase' and ref_type = 'payment'
                 and ref in (select id::text from public.payments_credits where provider <> 'test')) then
    raise exception 'rollback refused: real purchases are in credit_ledger';
  end if;
end $$;

-- every overload of every function these migrations created
do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.proname = any (array[
       'report_order_create',
       '_credit_result', '_credit_wallet_lock', '_credit_write', '_credits_settle', 'credit_ledger_append_only',
       'credit_setting', 'credits_block_open', 'credits_capture', 'credits_expire', 'credits_grant', 'credits_hold',
       'credits_question_settle', 'credits_refund', 'credits_release', 'credits_spend', 'payment_mark_paid',
       'report_append_only', 'report_block_code_ok', 'report_block_codes_ok', 'report_order_expire', 'report_order_new',
       'report_order_open', 'report_order_postcheck', 'report_order_step', 'report_order_take',
       'report_orders_created_event', 'report_orders_no_delete', 'report_repeat_candidate', 'report_review_set',
       'report_settings_set', 'report_transition_ok'])
  loop
    execute 'drop function ' || f.sig || ' cascade';
  end loop;
end $$;

drop table if exists public.payments_credits, public.credit_ledger, public.credit_wallets, public.credit_packs,
  public.credit_settings cascade;
drop table if exists public.report_opens, public.report_order_events, public.report_review_settings_events,
  public.report_review_settings, public.report_orders cascade;
drop index if exists public.ext_installs_user;
alter table public.ext_installs drop column if exists user_id;

-- the private bucket of ready briefs: removed only while empty (a file in it = a brief was built; then by hand)
do $$ begin
  if to_regclass('storage.buckets') is not null then
    if to_regclass('storage.objects') is not null then
      execute 'delete from storage.buckets b where b.id = ''report-files''
                 and not exists (select 1 from storage.objects o where o.bucket_id = b.id)';
    else
      delete from storage.buckets where id = 'report-files';
    end if;
  end if;
end $$;
-- pgcrypto stays: Supabase has it anyway, other tables may use it.

commit;
