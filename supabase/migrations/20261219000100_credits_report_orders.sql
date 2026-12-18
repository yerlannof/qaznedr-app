-- «Справка по блоку» order + credit hold in ONE transaction (contract SITE ↔ CONVEYOR 18.12).
-- Needs CONVEYOR's migration 20261218235900_report_orders.sql (report_orders, report_order_new, report_block_codes_ok) first.
-- No credits → no order. Price is computed here from credit_settings (cost_block_brief × blocks), never taken from the client.
-- Repeat with the same p_idem returns the same order id and charges nothing.
create or replace function public.report_order_create(p_user uuid, p_block_codes text[], p_idem text)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  w credit_wallets; prev credit_ledger; n integer; k integer; oid uuid; h jsonb;
begin
  k := coalesce(array_length(p_block_codes, 1), 0);
  if k = 0 or k > 20 then raise exception 'report_order_create: 1..20 blocks, got %', k; end if;
  if not report_block_codes_ok(p_block_codes) then        -- CONVEYOR's strict check, same as app/server/block_card.py
    return jsonb_build_object('ok', false, 'error', 'bad_block_code');
  end if;
  w := _credit_wallet_lock(p_user);
  select * into prev from credit_ledger where idem_key = 'order:' || p_idem;
  if found then
    if prev.user_id <> p_user then raise exception 'report_order_create: idem belongs to another user'; end if;
    return jsonb_build_object('ok', true, 'order_id', prev.ref, 'charged', 0, 'balance', w.balance, 'repeat', true);
  end if;
  n := (credit_setting('cost_block_brief'))::text::int * k;
  if w.balance < n then
    return jsonb_build_object('ok', false, 'error', 'no_credits', 'balance', w.balance, 'need', n);
  end if;
  oid := gen_random_uuid();
  perform report_order_new(oid, p_user, p_block_codes, n);          -- CONVEYOR: row status 'new' + first event
  h := credits_hold(p_user, 'block_brief', 'order', oid::text, n, 'order:' || p_idem, 'site');
  if not (h->>'ok')::boolean then raise exception 'report_order_create: hold failed %', h; end if;
  return jsonb_build_object('ok', true, 'order_id', oid, 'charged', n, 'balance', (h->>'balance')::int, 'repeat', false);
end $$;

revoke all on function public.report_order_create(uuid, text[], text) from public, anon, authenticated;
grant execute on function public.report_order_create(uuid, text[], text) to service_role;
