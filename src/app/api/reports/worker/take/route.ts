import { billingDb, reply } from '@/lib/billing/credits';
import { WORKER_RE, workerOk } from '@/lib/reports/worker-auth';

export const dynamic = 'force-dynamic';

/** POST /api/reports/worker/take {worker} → {order: {id, block_codes, attempts} | null} (report_order_take, skip locked). */
export async function POST(request: Request) {
  if (!workerOk(request)) return reply({ error: 'unauthorized' }, 401);
  const db = billingDb();
  if (!db) return reply({ error: 'unavailable' }, 503);
  let worker = '';
  try {
    worker = String(
      ((await request.json()) as { worker?: unknown }).worker ?? ''
    );
  } catch {
    /* empty body */
  }
  if (!WORKER_RE.test(worker)) return reply({ error: 'bad_worker' }, 400);
  const { data, error } = await db.rpc('report_order_take', {
    p_worker: worker,
  });
  if (error) return reply({ error: 'unavailable' }, 503);
  const rows = (data ?? []) as {
    id: string;
    block_codes: string[];
    attempts: number;
  }[];
  return reply({ order: rows[0] ?? null });
}
