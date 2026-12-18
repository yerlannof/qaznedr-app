-- credits v2 — refresh before reading (SITE 18.12, ПРАВКА ПОРЯДОЧКИ к 20261219000200, 17a506d50d).
-- Lots burn and plan months are granted only inside _credit_wallet_lock, and nothing runs it on a schedule. The cabinet
-- and the plugin read the wallet directly, so they would show burned credits and miss a year plan's new month.
-- credits_refresh(user) takes the same lock (tick of plans + burn of expired lots) and returns the fresh wallet;
-- the site calls it right before reading. Applied after 20261219000200; no begin/commit — run the file whole.

create or replace function public.credits_refresh(p_user uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare w public.credit_wallets;
begin
  if p_user is null then raise exception 'user required'; end if;
  w := _credit_wallet_lock(p_user);
  return jsonb_build_object('balance', w.balance, 'held', w.held);
end $$;

revoke all on function public.credits_refresh(uuid) from public, anon, authenticated;
grant execute on function public.credits_refresh(uuid) to service_role;
