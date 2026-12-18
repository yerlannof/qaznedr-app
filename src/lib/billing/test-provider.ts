/**
 * Test provider for preview deployments: plays the provider's part so the whole path (checkout → signed notice → credits)
 * can be tried before any contract. Off in production (getProvider) and without BILLING_TEST_SECRET.
 */
import { createHmac, timingSafeEqual } from 'crypto';
import type { CheckoutInput, PaymentProvider, WebhookResult } from './provider';

function secret(): string | null {
  const s = process.env.BILLING_TEST_SECRET ?? '';
  return s.length >= 32 ? s : null;
}

export function testSign(body: string): string | null {
  const s = secret();
  return s ? createHmac('sha256', s).update(body).digest('hex') : null;
}

function sameHex(a: string, b: string): boolean {
  if (!/^[a-f0-9]{64}$/.test(a) || !/^[a-f0-9]{64}$/.test(b)) return false;
  return timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'));
}

export function testProvider(): PaymentProvider | null {
  if (!secret()) return null;
  return {
    name: 'test',
    async createCheckout(input: CheckoutInput) {
      const q = new URLSearchParams({
        payment: input.paymentId,
        amount: String(input.amountKzt),
        next: input.successUrl,
      });
      q.set('sig', testSign(q.toString()) ?? '');
      return { redirectUrl: `/api/billing/test-pay?${q.toString()}` };
    },
    async parseWebhook(request: Request): Promise<WebhookResult | null> {
      const raw = await request.text();
      const want = testSign(raw);
      const got = request.headers.get('x-test-signature') ?? '';
      if (!want || !sameHex(got, want)) return null;
      try {
        const b = JSON.parse(raw) as Partial<WebhookResult>;
        if (
          typeof b.paymentId !== 'string' ||
          typeof b.providerTxId !== 'string' ||
          typeof b.amountKzt !== 'number' ||
          (b.status !== 'paid' && b.status !== 'failed')
        )
          return null;
        return b as WebhookResult;
      } catch {
        return null;
      }
    },
    ack() {
      return Response.json({ ok: true });
    },
  };
}
