import { UUID_RE, billingDb, reply } from '@/lib/billing/credits';
import { WORKER_RE, WORKER_STEPS, workerOk } from '@/lib/reports/worker-auth';

export const dynamic = 'force-dynamic';

/**
 * POST /api/reports/worker/step {order, from, to, worker, p} → {status} (report_order_step: checked move + event row;
 * on failed|stop it releases the credit hold in the same transaction). Only moves out of 'building'.
 */
export async function POST(request: Request) {
  if (!workerOk(request)) return reply({ error: 'unauthorized' }, 401);
  const db = billingDb();
  if (!db) return reply({ error: 'unavailable' }, 503);
  let b: {
    order?: unknown;
    from?: unknown;
    to?: unknown;
    worker?: unknown;
    p?: unknown;
  } = {};
  try {
    b = (await request.json()) as typeof b;
  } catch {
    /* empty body */
  }
  const order = String(b.order ?? '');
  const from = String(b.from ?? '');
  const to = String(b.to ?? '');
  const worker = String(b.worker ?? '');
  if (!UUID_RE.test(order) || !WORKER_RE.test(worker))
    return reply({ error: 'bad_request' }, 400);
  if (!(WORKER_STEPS[from] ?? []).includes(to))
    return reply({ error: 'step_not_allowed' }, 403);
  const p = b.p && typeof b.p === 'object' && !Array.isArray(b.p) ? b.p : {};
  if (JSON.stringify(p).length > 32_000)
    return reply({ error: 'too_big' }, 413);
  const { data, error } = await db.rpc('report_order_step', {
    p_order: order,
    p_from: from,
    p_to: to,
    p_actor: `worker:${worker}`,
    p,
  });
  // A status that moved meanwhile, a missing field or a gate refused by the SQL side: 409, details stay in Supabase logs.
  if (error) return reply({ error: 'step_refused' }, 409);
  return reply({ status: data });
}
