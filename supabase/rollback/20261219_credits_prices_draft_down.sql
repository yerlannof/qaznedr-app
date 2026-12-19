-- Undo supabase/apply/credits_prices_draft.sql. Refuses once any payment references one of these packs:
-- then the packs are switched off (active = false) instead, as decided for test packs before master.
do $$
begin
  perform set_config('qz.actor', 'erlan: prices draft undo', true);
  if exists (select 1 from public.payments_credits where pack_id in
      ('plan-razvedchik-m','plan-geolog-m','plan-partiya-m','plan-ekspediciya-m',
       'plan-razvedchik-y','plan-geolog-y','plan-partiya-y','plan-ekspediciya-y','top-100','top-300')) then
    raise exception 'STOP: payments reference these packs — switch them off with active = false instead';
  end if;
  delete from public.credit_packs where id in
      ('plan-razvedchik-m','plan-geolog-m','plan-partiya-m','plan-ekspediciya-m',
       'plan-razvedchik-y','plan-geolog-y','plan-partiya-y','plan-ekspediciya-y','top-100','top-300');
  delete from public.credit_settings where key = 'prices_approved';
end $$;
