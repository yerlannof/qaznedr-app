import {
  billingDb,
  reply,
  sessionUserId,
  setting,
} from '@/lib/billing/credits';
import {
  getProvider,
  packOnSale,
  TEST_PACK_PREFIX,
} from '@/lib/billing/provider';

export const dynamic = 'force-dynamic';

const LOCALES = new Set(['ru', 'kz', 'en', 'zh']);

/** POST /api/billing/checkout {pack, locale} → {redirectUrl}. The price comes from credit_packs, never from the client. */
export async function POST(request: Request) {
  const user = await sessionUserId();
  if (!user) return reply({ error: 'unauthorized' }, 401);
  const provider = getProvider();
  if (!provider) return reply({ error: 'card_payment_off' }, 409);
  const db = billingDb();
  if (!db) return reply({ error: 'unavailable' }, 503);

  let packId = '';
  let locale = 'ru';
  try {
    const b = (await request.json()) as { pack?: unknown; locale?: unknown };
    packId = String(b.pack ?? '');
    if (LOCALES.has(String(b.locale))) locale = String(b.locale);
  } catch {
    /* empty body */
  }
  const { data: pack } = await db
    .from('credit_packs')
    .select('*') // v2: kind / period; v1: absent
    .eq('id', packId)
    .maybeSingle();
  if (!pack || !pack.active || !packOnSale(String(pack.id), provider))
    return reply({ error: 'no_pack' }, 404);
  if (!pack.price_kzt) return reply({ error: 'no_price' }, 409);
  // Prices in tenge are Erlan's word: a real pack is sold only after the row prices_approved = true (test-* packs are exempt).
  if (
    !String(pack.id).startsWith(TEST_PACK_PREFIX) &&
    String(await setting<unknown>(db, 'prices_approved', false)) !== 'true'
  )
    return reply({ error: 'prices_not_approved' }, 409);
  // Erlan 18.12: a top-up pack is sold only to a client with an active plan (like Higgsfield).
  if (
    pack.kind === 'pack' &&
    (await setting<boolean>(db, 'topup_needs_plan', false))
  ) {
    const { data: sub } = await db
      .from('credit_subscriptions')
      .select('id')
      .eq('user_id', user)
      .eq('status', 'active')
      .maybeSingle();
    if (!sub) return reply({ error: 'needs_plan' }, 409);
  }

  const { data: pay, error } = await db
    .from('payments_credits')
    .insert({
      user_id: user,
      provider: provider.name,
      pack_id: pack.id,
      credits: pack.credits,
      amount_kzt: pack.price_kzt,
    })
    .select('id')
    .single();
  if (error || !pay) return reply({ error: 'unavailable' }, 503);

  const origin = new URL(request.url).origin;
  const { redirectUrl } = await provider.createCheckout({
    paymentId: pay.id,
    amountKzt: pack.price_kzt,
    description:
      pack.kind === 'plan'
        ? `QAZNEDR: plan ${pack.credits} credits/month, ${pack.period}`
        : `QAZNEDR: ${pack.credits} credits`,
    successUrl: `${origin}/${locale}/account?paid=${pay.id}`,
    webhookUrl: `${origin}/api/billing/webhook/${provider.name}`,
  });
  return reply({ redirectUrl });
}
