import { NextResponse } from 'next/server';
import {
  UUID_RE,
  billingDb,
  reply,
  sessionUserId,
} from '@/lib/billing/credits';

export const dynamic = 'force-dynamic';

const BUCKET = 'report-files';

/**
 * GET /api/reports/open?order=<uuid> — the buyer opens its ready brief. report_order_open (CONVEYOR) checks the owner and
 * the status, writes the open into report_opens and moves ready → opened; the file goes out as a 60-second signed link.
 * Someone else's order and a missing one answer the same 404.
 */
export async function GET(request: Request) {
  const user = await sessionUserId();
  if (!user) return reply({ error: 'unauthorized' }, 401);
  const db = billingDb();
  if (!db) return reply({ error: 'unavailable' }, 503);
  const order = new URL(request.url).searchParams.get('order') ?? '';
  if (!UUID_RE.test(order)) return reply({ error: 'not_found' }, 404);
  const { data: key, error } = await db.rpc('report_order_open', {
    p_order: order,
    p_user: user,
  });
  if (error) return reply({ error: 'unavailable' }, 503);
  if (!key) return reply({ error: 'not_found' }, 404);
  const { data: link } = await db.storage
    .from(BUCKET)
    .createSignedUrl(String(key), 60);
  if (!link?.signedUrl) return reply({ error: 'unavailable' }, 503);
  return NextResponse.redirect(link.signedUrl, 303);
}
