/** Server-side access to credits (migration 20261219000000_credits_v1.sql). Every money move goes through a SQL function. */
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/services/auth.config';

export const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const NO_STORE = { 'Cache-Control': 'private, no-store' };

export function billingDb(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

export function reply(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: NO_STORE });
}

/** Signed-in buyer (marketplace_accounts.id). The env admin has no uuid and no wallet. */
export async function sessionUserId(): Promise<string | null> {
  const session = await getServerSession(authOptions);
  const id = (session?.user as { id?: string } | undefined)?.id ?? '';
  return UUID_RE.test(id) ? id : null;
}

export type CreditResult =
  | {
      ok: true;
      charged: number;
      balance: number;
      held?: number;
      repeat?: boolean;
      free?: string;
      ledger_id?: number;
    }
  | { ok: false; error: 'no_credits'; balance: number; need: number };

export async function rpcCredit(
  db: SupabaseClient,
  fn: string,
  args: Record<string, unknown>
): Promise<CreditResult> {
  const { data, error } = await db.rpc(fn, args);
  if (error) throw new Error(`credits rpc ${fn} failed`); // details stay in Supabase logs, not in the answer
  return data as CreditResult;
}

export async function setting<T>(
  db: SupabaseClient,
  key: string,
  fallback: T
): Promise<T> {
  const { data } = await db
    .from('credit_settings')
    .select('value')
    .eq('key', key)
    .maybeSingle();
  const v = (data as { value?: unknown } | null)?.value;
  return v === undefined || v === null ? fallback : (v as T);
}
