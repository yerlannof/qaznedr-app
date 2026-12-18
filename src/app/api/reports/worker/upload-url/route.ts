import { UUID_RE, billingDb, reply } from '@/lib/billing/credits';
import { WORKER_FILES, workerOk } from '@/lib/reports/worker-auth';

export const dynamic = 'force-dynamic';

const BUCKET = 'report-files'; // private, created by CONVEYOR's migration

/** POST /api/reports/worker/upload-url {order, file} → {path, signedUrl, token}: one file of a building order. */
export async function POST(request: Request) {
  if (!workerOk(request)) return reply({ error: 'unauthorized' }, 401);
  const db = billingDb();
  if (!db) return reply({ error: 'unavailable' }, 503);
  let b: { order?: unknown; file?: unknown } = {};
  try {
    b = (await request.json()) as typeof b;
  } catch {
    /* empty body */
  }
  const order = String(b.order ?? '');
  const file = String(b.file ?? '');
  if (!UUID_RE.test(order) || !WORKER_FILES.has(file))
    return reply({ error: 'bad_request' }, 400);
  const { data: o } = await db
    .from('report_orders')
    .select('status')
    .eq('id', order)
    .maybeSingle();
  if (!o) return reply({ error: 'no_order' }, 404);
  if (o.status !== 'building') return reply({ error: 'not_building' }, 409);
  const path = `${order}/${file}`;
  const { data, error } = await db.storage
    .from(BUCKET)
    .createSignedUploadUrl(path, { upsert: true });
  if (error || !data) return reply({ error: 'unavailable' }, 503);
  return reply({ path, signedUrl: data.signedUrl, token: data.token });
}
