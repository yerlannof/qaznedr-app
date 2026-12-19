import {
  billingDb,
  claimSignupBonus,
  reply,
  sessionUserId,
  setting,
} from '@/lib/billing/credits';
import { getProvider, packOnSale } from '@/lib/billing/provider';

export const dynamic = 'force-dynamic';

/** GET /api/billing/me — the account page: balance, last 50 ledger rows, packs on sale, plugin keys, last 30 orders. */
export async function GET() {
  const user = await sessionUserId();
  if (!user) return reply({ error: 'unauthorized' }, 401);
  const db = billingDb();
  if (!db) return reply({ error: 'unavailable' }, 503);

  const bonus = await setting<number>(db, 'signup_bonus', 0);
  if (bonus > 0) await claimSignupBonus(db, user, bonus).catch(() => null); // must not break the page

  // credits v2: plans tick and expired lots burn only under the wallet lock — refresh before reading
  // (ПРАВКА ПОРЯДОЧКИ 18.12). Before 20261219000300 is applied the function is absent: read as in v1.
  await db.rpc('credits_refresh', { p_user: user }).then(
    () => null,
    () => null
  );
  const now = new Date().toISOString();
  const needsPlan = await setting<boolean>(db, 'topup_needs_plan', false);
  const [w, l, p, k, o, s, b, bl] = await Promise.all([
    db
      .from('credit_wallets')
      .select('balance, held, expires_at')
      .eq('user_id', user)
      .maybeSingle(),
    db
      .from('credit_ledger')
      .select(
        'id, at, kind, d_balance, d_held, action, ref_type, ref, balance_after'
      )
      .eq('user_id', user)
      .order('id', { ascending: false })
      .limit(50),
    db
      .from('credit_packs')
      .select('*') // v2 adds kind / period / valid_days; with v1 they are simply absent
      .eq('active', true)
      .order('sort'),
    db
      .from('ext_installs')
      .select('key_hash, created_at')
      .eq('user_id', user)
      .is('blocked', null)
      .order('created_at'),
    db
      .from('report_orders')
      .select(
        'id, block_codes, status, error, created_at, ready_at, repeat_of, credits_held'
      )
      .eq('user_id', user)
      .order('created_at', { ascending: false })
      .limit(30),
    // credits v2 tables: absent before v2 is applied → error → treated as «no plan», «nothing burns»
    db
      .from('credit_subscriptions')
      .select('pack_id, period, paid_until')
      .eq('user_id', user)
      .eq('status', 'active')
      .maybeSingle(),
    db
      .from('credit_lots')
      .select('left_n, expires_at')
      .eq('user_id', user)
      .gt('left_n', 0)
      .not('expires_at', 'is', null)
      .gt('expires_at', now)
      .order('expires_at')
      .limit(1),
    // v2.1: bonus credits pay only for block openings and geologist questions — show how many of the balance are bonus
    db
      .from('credit_lots')
      .select('left_n')
      .eq('user_id', user)
      .eq('source', 'bonus')
      .gt('left_n', 0)
      .gt('expires_at', now),
  ]);
  const sub = s.error ? null : s.data;
  const burn = b.error ? null : (b.data?.[0] ?? null);
  return reply({
    balance: w.data?.balance ?? 0,
    held: w.data?.held ?? 0,
    expiresAt: w.data?.expires_at ?? null,
    ledger: l.data ?? [],
    packs: (p.data ?? [])
      .filter((x) => packOnSale(String(x.id), getProvider()))
      .map((x) => ({
        id: x.id,
        credits: x.credits,
        price_kzt: x.price_kzt,
        kind: x.kind ?? 'pack',
        period: x.period ?? null,
        validDays: x.valid_days ?? null,
      })),
    plan: sub
      ? { pack: sub.pack_id, period: sub.period, paidUntil: sub.paid_until }
      : null,
    burn: burn ? { n: burn.left_n, at: burn.expires_at } : null,
    bonusLeft: bl.error
      ? 0
      : (bl.data ?? []).reduce((t, x) => t + (x.left_n as number), 0),
    topupNeedsPlan: !!needsPlan,
    // real packs need Erlan's prices_approved; the test provider (preview only) sells test-* packs only
    cardPayment:
      !!getProvider() &&
      (getProvider()?.name === 'test' ||
        String(await setting<unknown>(db, 'prices_approved', false)) ===
          'true'),
    keys: (k.data ?? []).map((r) => ({
      id: String(r.key_hash).slice(0, 8),
      createdAt: r.created_at,
    })),
    // «Мои справки»: the client sees only its own orders and a coarse status; the file opens via /api/reports/open.
    orders: (o.data ?? []).map((r) => ({
      id: r.id,
      blocks: r.block_codes,
      // CONVEYOR 18.12: a free repeat whose block data changed is stopped with no_credits_after_update when the
      // balance cannot cover the new brief: nothing was charged, the client has to pay and order again.
      status: ['ready', 'opened'].includes(r.status)
        ? 'ready'
        : r.status === 'stop' && r.error === 'no_credits_after_update'
          ? 'needs_payment'
          : ['failed', 'stop', 'rejected', 'expired'].includes(r.status)
            ? 'closed'
            : 'building',
      createdAt: r.created_at,
      free: !!r.repeat_of && !r.credits_held,
    })),
  });
}
