import 'server-only';
import { revalidateTag } from 'next/cache';

/**
 * One tag for every cached read of the public showcase (the /leads
 * catalogue data and the sitemap codes). A time limit alone is not enough:
 * Vercel serves the expired entry once and refreshes it in the background,
 * so a withdrawn or sold card could reach the next visitor long after the
 * change. Every write to the `leads` table must call invalidateShowcase();
 * src/__tests__/lib/leads/showcase-cache-writers.test.ts fails otherwise.
 * Outside the app (import script, manual edits in the Supabase panel) call
 * POST /api/revalidate with the shared secret.
 */
export const SHOWCASE_TAG = 'showcase-leads';

/** Safety net only; the event above is what retires a card. */
export const SHOWCASE_CACHE_SECONDS = 60;

export function invalidateShowcase(): void {
  revalidateTag(SHOWCASE_TAG);
}
