import { billingDb, reply } from '@/lib/billing/credits';
import { getProvider } from '@/lib/billing/provider';

export const dynamic = 'force-dynamic';

/** POST /api/billing/webhook/<provider> — the provider's signed notice. The only path that credits a payment. */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ provider: string }> }
) {
  const { provider: name } = await params;
  const provider = getProvider();
  if (!provider || provider.name !== name)
    return reply({ error: 'not_found' }, 404);
  const db = billingDb();
  if (!db) return reply({ error: 'unavailable' }, 503); // the provider retries

  const notice = await provider.parseWebhook(request);
  if (!notice) return reply({ error: 'bad_signature' }, 401);

  if (notice.status === 'failed') {
    await db
      .from('payments_credits')
      .update({ status: 'failed' })
      .eq('id', notice.paymentId)
      .eq('status', 'created');
    return provider.ack();
  }
  const { error } = await db.rpc('payment_mark_paid', {
    p_payment_id: notice.paymentId,
    p_provider: provider.name,
    p_provider_tx_id: notice.providerTxId,
    p_amount_kzt: notice.amountKzt,
  });
  // Unknown payment or amount mismatch: do not ack as success, nothing is credited; details stay in Supabase logs.
  if (error) return reply({ error: 'rejected' }, 400);
  return provider.ack();
}
