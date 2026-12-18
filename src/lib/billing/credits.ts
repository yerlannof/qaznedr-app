/** Server-side access to credits (migration 20261219000000_credits_v1.sql). Every money move goes through a SQL function. */
import { createHash, randomUUID } from 'node:crypto';
import { cookies, headers } from 'next/headers';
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

/** E-mail of the signed-in buyer (for the one-bonus-per-e-mail guard, normalized in SQL). */
export async function sessionEmail(): Promise<string | null> {
  const session = await getServerSession(authOptions);
  return session?.user?.email ?? null;
}

const DEVICE_COOKIE = 'qz_dev';

/**
 * Signup bonus with the farm guard (credits v2.1, Erlan 18.12 «бесплатная защита сейчас»): one bonus per normalized
 * e-mail, per device (long-lived cookie set here), and a few per IP a day. The IP is passed only as an HMAC.
 * Before v2.1 is applied the function is absent → the v1 direct grant (idempotent per user).
 */
export async function claimSignupBonus(
  db: SupabaseClient,
  user: string,
  bonus: number
): Promise<void> {
  const jar = await cookies();
  let device = jar.get(DEVICE_COOKIE)?.value ?? '';
  if (!/^[0-9a-f-]{36}$/.test(device)) {
    device = randomUUID();
    jar.set(DEVICE_COOKIE, device, {
      httpOnly: true,
      secure: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 730,
    });
  }
  const h = await headers();
  const ip =
    h.get('x-real-ip')?.trim() ||
    h.get('x-forwarded-for')?.split(',')[0].trim() ||
    '';
  const secret = process.env.NEXTAUTH_SECRET || '';
  const ipHash =
    ip && secret
      ? createHash('sha256').update(`qz-bonus:${secret}:${ip}`).digest('hex')
      : null;
  const { error } = await db.rpc('credits_signup_bonus', {
    p_user: user,
    p_email: await sessionEmail(),
    p_device: device,
    p_ip_hash: ipHash,
  });
  if (error?.code === 'PGRST202') {
    // v2.1 not applied yet: v1 behaviour
    await rpcCredit(db, 'credits_grant', {
      p_user: user,
      p_n: bonus,
      p_kind: 'bonus',
      p_ref_type: 'signup',
      p_ref: user,
      p_idem: `signup:${user}`,
      p_actor: 'system',
    }).catch(() => null);
  }
  // any other error: no bonus now, the page still works; the next visit tries again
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
