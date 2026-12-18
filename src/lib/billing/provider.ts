/**
 * Card payment provider = an adapter (Erlan 18.12: «провайдер — потом решим»). The schema (payments_credits) and the credit
 * functions do not know which provider is used; adding a real one = one new file implementing PaymentProvider + a line in
 * PROVIDERS. Secrets live only in encrypted Vercel settings, server side (Erlan 18.12), never in code, git or logs.
 */
import { testProvider } from './test-provider';

export type CheckoutInput = {
  paymentId: string; // our payments_credits.id — the provider must send it back in the notice
  amountKzt: number;
  description: string;
  successUrl: string; // where the buyer lands; landing there does NOT credit anything
  webhookUrl: string; // the signed notice from the provider is the only thing that credits
};

export type WebhookResult = {
  paymentId: string;
  providerTxId: string;
  amountKzt: number;
  status: 'paid' | 'failed';
};

export interface PaymentProvider {
  readonly name: string;
  createCheckout(input: CheckoutInput): Promise<{ redirectUrl: string }>;
  /** Check the provider's signature on the raw body. null = not from the provider (answer 401, credit nothing). */
  parseWebhook(request: Request): Promise<WebhookResult | null>;
  /** The answer that makes the provider stop retrying the notice. */
  ack(): Response;
}

const PROVIDERS: Record<string, () => PaymentProvider | null> = {
  test: testProvider,
};

/** The configured provider, or null when card payment is off. The test provider never runs in production. */
/** Packs with this id prefix exist only for the test provider (the packs table is shared by preview and production). */
export const TEST_PACK_PREFIX = 'test-';

/** Is this pack on sale under the current provider? Test packs: only with the test provider; real packs: never with it. */
export function packOnSale(
  packId: string,
  provider: PaymentProvider | null
): boolean {
  const isTest = packId.startsWith(TEST_PACK_PREFIX);
  return provider?.name === 'test' ? isTest : !isTest;
}

export function getProvider(): PaymentProvider | null {
  const name = (process.env.BILLING_PROVIDER ?? '').trim();
  if (!name) return null;
  if (name === 'test' && process.env.VERCEL_ENV === 'production') return null;
  const make = PROVIDERS[name];
  return make ? make() : null;
}
