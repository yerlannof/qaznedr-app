import { getProvider } from '@/lib/billing/provider';
import { testSign } from '@/lib/billing/test-provider';
import { reply } from '@/lib/billing/credits';

export const dynamic = 'force-dynamic';

/**
 * GET /api/billing/test-pay — the test provider's «payment page» (preview only): sends the signed notice to our own webhook,
 * exactly as a real provider would, then returns the buyer to the account page. Does nothing in production.
 */
export async function GET(request: Request) {
  const provider = getProvider();
  if (!provider || provider.name !== 'test')
    return reply({ error: 'not_found' }, 404);
  const url = new URL(request.url);
  const q = new URLSearchParams(url.search);
  const sig = q.get('sig') ?? '';
  q.delete('sig');
  if (!sig || sig !== testSign(q.toString()))
    return reply({ error: 'bad_signature' }, 401);

  const next = q.get('next') ?? '/';
  const body = JSON.stringify({
    paymentId: q.get('payment'),
    providerTxId: `test-${Date.now()}`,
    amountKzt: Number(q.get('amount')),
    status: 'paid',
  });
  const res = await fetch(`${url.origin}/api/billing/webhook/test`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-test-signature': testSign(body) ?? '',
      // preview deployments sit behind Vercel protection; the same bypass header the probes use
      ...(process.env.VERCEL_AUTOMATION_BYPASS_SECRET
        ? {
            'x-vercel-protection-bypass':
              process.env.VERCEL_AUTOMATION_BYPASS_SECRET,
          }
        : {}),
    },
    body,
  });
  const target = new URL(next.startsWith(url.origin) ? next : '/', url.origin);
  if (!res.ok) target.searchParams.set('test_pay', 'failed');
  return Response.redirect(target.toString(), 303);
}
