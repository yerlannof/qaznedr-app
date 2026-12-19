-- Draft tariff grid in tenge (Erlan 18.12 «Да, как черновик»; top-ups «Только к тарифу»; year −20 % = 12 months for 9.6).
-- Run ONLY after ПРИНЯТ v2 (credits v2 applied) and after Erlan's «да» on these prices; one Run, whole file.
-- Nothing is sold by this file: prices_approved = false keeps the site on «черновик» and the checkout refuses real packs
-- (409 prices_not_approved); turning sales on is a separate «да» before sales:
--   set qz.actor = 'erlan'; update credit_settings set value = 'true' where key = 'prices_approved';
-- A plan's credits arrive every month (a year plan too: 12 monthly grants). Every change is journaled (credit_config_events).
do $$
begin
  if not exists (select 1 from information_schema.columns
                  where table_schema = 'public' and table_name = 'credit_packs' and column_name = 'kind') then
    raise exception 'STOP: credits v2 is not applied (credit_packs.kind is absent)';
  end if;
  if exists (select 1 from public.credit_packs where id not like 'test-%') then
    raise exception 'STOP: credit_packs already holds real packs — send the rows to САЙТ';
  end if;
  perform set_config('qz.actor', 'erlan: prices draft 18.12', true);
  insert into public.credit_packs (id, credits, price_kzt, active, sort, kind, period, valid_days) values
    ('plan-razvedchik-m',  150,   29900, true, 11, 'plan', 'month', null),
    ('plan-geolog-m',      500,   84900, true, 12, 'plan', 'month', null),
    ('plan-partiya-m',    1500,  214900, true, 13, 'plan', 'month', null),
    ('plan-ekspediciya-m',5000,  599000, true, 14, 'plan', 'month', null),
    ('plan-razvedchik-y',  150,  287040, true, 21, 'plan', 'year',  null),
    ('plan-geolog-y',      500,  815040, true, 22, 'plan', 'year',  null),
    ('plan-partiya-y',    1500, 2063040, true, 23, 'plan', 'year',  null),
    ('plan-ekspediciya-y',5000, 5750400, true, 24, 'plan', 'year',  null),
    ('top-100',            100,   24900, true, 31, 'pack', null,    90),
    ('top-300',            300,   69900, true, 32, 'pack', null,    90);
  insert into public.credit_settings (key, value, note) values
    ('prices_approved', 'false', 'Erlan: true = prices approved and real packs on sale (separate «да» before sales)')
  on conflict (key) do nothing;
end $$;

select (select count(*) from public.credit_packs where id not like 'test-%' and active)            as real_packs,     -- 10
       (select count(*) from public.credit_packs where kind = 'plan' and period = 'month')         as plans_month,    -- 4
       (select count(*) from public.credit_packs where kind = 'plan' and period = 'year')          as plans_year,     -- 4
       (select coalesce(sum(price_kzt), 0) from public.credit_packs where id not like 'test-%')    as price_sum,      -- 9939020
       (select value from public.credit_settings where key = 'prices_approved')                     as prices_approved, -- false
       (select count(*) from public.credit_config_events where tbl = 'credit_packs'
           and actor = 'erlan: prices draft 18.12')                                                 as journaled,      -- 10
       case when (select count(*) from public.credit_packs where id not like 'test-%' and active) = 10
             and (select value from public.credit_settings where key = 'prices_approved') = 'false'::jsonb
            then 'OK' else 'STOP' end                                                               as verdict;
