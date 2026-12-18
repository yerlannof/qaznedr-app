/**
 * CONVEYOR's worker (runs on our machine) talks to the order queue only through /api/reports/worker/*.
 * Its token is never stored on the server: only sha256(token) in the encrypted Vercel setting REPORT_WORKER_TOKEN_SHA256.
 * Revoke = change that setting. The worker may move an order only out of 'building' (review | failed | stop) and upload
 * its own files while the order is building; 'ready' stays with a human (approval_ref), not with the worker.
 * 'hold' = the builder's red stop gate (exit 2): the brief goes to a human, the credits stay on hold (Erlan p.10).
 */
import { createHash, timingSafeEqual } from 'crypto';

export const WORKER_RE = /^[a-z0-9_-]{1,32}$/;

export function workerOk(request: Request): boolean {
  const want = (process.env.REPORT_WORKER_TOKEN_SHA256 ?? '')
    .trim()
    .toLowerCase();
  const token = request.headers.get('x-qz-worker') ?? '';
  if (!/^[a-f0-9]{64}$/.test(want) || token.length < 32 || token.length > 128)
    return false;
  const got = createHash('sha256').update(token).digest();
  return timingSafeEqual(got, Buffer.from(want, 'hex'));
}

export const WORKER_STEPS: Record<string, string[]> = {
  building: ['review', 'hold', 'failed', 'stop'],
};

export const WORKER_FILES = new Set([
  'brief.html',
  'brief.pdf',
  'gate_summary.json',
  'SHA256SUMS',
]);
