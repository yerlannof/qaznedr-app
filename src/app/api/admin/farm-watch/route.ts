import { NextRequest } from 'next/server';
import { requireAdmin, forbidden } from '@/lib/auth/admin';
import { billingDb, reply } from '@/lib/billing/credits';

export const dynamic = 'force-dynamic';

/**
 * GET /api/admin/farm-watch?hours=24&min=3 — the «похоже на ферму» sensor (credits v2.1, Erlan 18.12): groups of new
 * accounts on one device or one IP in the window. Keys are shortened hashes; no e-mails, no IPs. A group with many
 * accounts and no purchases is the signal to turn on the SMS step (a separate «да»).
 */
export async function GET(request: NextRequest) {
  const admin = await requireAdmin();
  if (!admin) return forbidden();
  const db = billingDb();
  if (!db) return reply({ error: 'unavailable' }, 503);
  const q = new URL(request.url).searchParams;
  const hours = Math.min(Math.max(Number(q.get('hours')) || 24, 1), 24 * 30);
  const min = Math.min(Math.max(Number(q.get('min')) || 3, 2), 1000);
  const { data, error } = await db.rpc('credits_farm_watch', {
    p_hours: hours,
    p_min: min,
  });
  if (error) return reply({ error: 'unavailable' }, 503);
  return reply({
    at: new Date().toISOString(),
    hours,
    min,
    groups: data ?? [],
  });
}
