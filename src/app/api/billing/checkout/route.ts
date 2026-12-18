import { billingDb, reply, sessionUserId } from '@/lib/billing/credits';
import { getProvider, packOnSale } from '@/lib/billing/provider';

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
    .select('id, credits, price_kzt, active')
    .eq('id', packId)
    .maybeSingle();
  if (!pack || !pack.active || !packOnSale(String(pack.id), provider))
    return reply({ error: 'no_pack' }, 404);
  if (!pack.price_kzt) return reply({ error: 'no_price' }, 409);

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
    description: `QAZNEDR: ${pack.credits} credits`,
    successUrl: `${origin}/${locale}/account?paid=${pay.id}`,
    webhookUrl: `${origin}/api/billing/webhook/${provider.name}`,
  });
  return reply({ redirectUrl });
}
