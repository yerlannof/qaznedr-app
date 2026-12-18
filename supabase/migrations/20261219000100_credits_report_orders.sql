-- «Справка по блоку» order + credit hold in ONE transaction (contract SITE ↔ CONVEYOR 18.12).
-- Needs CONVEYOR's migration 20261218235900_report_orders.sql (report_orders, report_order_new, report_block_codes_ok,
-- report_repeat_candidate) first. Free-repeat branch («повтор») is CONVEYOR's proposal 0eb684d3c4 (word of TASKS 18.12):
-- the same blocks within repeat_free_days are ordered without a hold, even at zero balance.
-- No credits → no order. Price is computed here from credit_settings (cost_block_brief × blocks), never taken from the client.
-- Repeat with the same p_idem returns the same order id and charges nothing (ledger idem, or report_orders.idem_key).
create or replace function public.report_order_create(p_user uuid, p_block_codes text[], p_idem text)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  w credit_wallets; prev credit_ledger; n integer; k integer; oid uuid; h jsonb; rep uuid; prev_free uuid;
begin
  k := coalesce(array_length(p_block_codes, 1), 0);
  if k = 0 or k > 20 then raise exception 'report_order_create: 1..20 blocks, got %', k; end if;
  if not report_block_codes_ok(p_block_codes) then
    return jsonb_build_object('ok', false, 'error', 'bad_block_code');
  end if;
  w := _credit_wallet_lock(p_user);
  select * into prev from credit_ledger where idem_key = 'order:' || p_idem;
  if found then
    if prev.user_id <> p_user then raise exception 'report_order_create: idem belongs to another user'; end if;
    return jsonb_build_object('ok', true, 'order_id', prev.ref, 'charged', 0, 'balance', w.balance, 'repeat', true);
  end if;
  -- повтор: бесплатный заказ строки резерва не имеет — повтор нажатия ищем по idem_key заказа
  select id into prev_free from report_orders where idem_key = 'order:' || p_idem and user_id = p_user;
  if found then
    return jsonb_build_object('ok', true, 'order_id', prev_free, 'charged', 0, 'balance', w.balance, 'repeat', true,
                              'free_repeat', true);
  end if;
  n := (credit_setting('cost_block_brief'))::text::int * k;
  -- повтор: та же справка тем же блокам ≤ repeat_free_days — без резерва, даже при нулевом балансе.
  -- n передаётся как цена на случай, если при сборке данные блока окажутся новыми (тогда резерв поставит очередь).
  rep := report_repeat_candidate(p_user, p_block_codes);
  if rep is not null then
    oid := gen_random_uuid();
    perform report_order_new(oid, p_user, p_block_codes, n, rep, p_idem);
    return jsonb_build_object('ok', true, 'order_id', oid, 'charged', 0, 'balance', w.balance, 'repeat', false,
                              'free_repeat', true, 'repeat_of', rep);
  end if;
  if w.balance < n then
    return jsonb_build_object('ok', false, 'error', 'no_credits', 'balance', w.balance, 'need', n);
  end if;
  oid := gen_random_uuid();
  perform report_order_new(oid, p_user, p_block_codes, n, null, p_idem);   -- idem_key unique: second guard
  h := credits_hold(p_user, 'block_brief', 'order', oid::text, n, 'order:' || p_idem, 'site');
  if not (h->>'ok')::boolean then raise exception 'report_order_create: hold failed %', h; end if;
  return jsonb_build_object('ok', true, 'order_id', oid, 'charged', n, 'balance', (h->>'balance')::int, 'repeat', false);
end $$;

revoke all on function public.report_order_create(uuid, text[], text) from public, anon, authenticated;
grant execute on function public.report_order_create(uuid, text[], text) to service_role;
