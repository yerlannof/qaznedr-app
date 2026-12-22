import { NOINDEX_HEADERS } from '@/lib/offer-files/manifest';

export const dynamic = 'force-dynamic';

/** The short address people type by hand: same as the Russian link. */
export function GET() {
  return new Response(null, {
    status: 302,
    headers: { ...NOINDEX_HEADERS, Location: '/offer/ru' },
  });
}
