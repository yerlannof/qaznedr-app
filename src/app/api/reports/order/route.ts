import {
  billingDb,
  reply,
  rpcCredit,
  sessionUserId,
} from '@/lib/billing/credits';
import { KEY_RE, hashKey, isBlockCode } from '@/lib/ext-block/rules';

export const dynamic = 'force-dynamic';

const IDEM_RE = /^[A-Za-z0-9-]{8,64}$/;

/**
 * POST /api/reports/order {blocks: string[], idem} — «Справка по блоку». From the plugin (x-qz-key of an account key) or
 * from the account page (session). The order and the credit hold are one transaction (report_order_create, contract with
 * CONVEYOR 18.12); the price comes from credit_settings. Same idem = same order, nothing charged twice.
 */
export async function POST(request: Request) {
  const db = billingDb();
  if (!db) return reply({ error: 'unavailable' }, 503);

  let user: string | null = null;
  const key = request.headers.get('x-qz-key') ?? '';
  if (key) {
    if (!KEY_RE.test(key)) return reply({ error: 'no_key' }, 401);
    const { data: inst } = await db
      .from('ext_installs')
      .select('user_id, blocked')
      .eq('key_hash', hashKey(key))
      .maybeSingle();
    if (!inst) return reply({ error: 'no_key' }, 401);
    if (inst.blocked) return reply({ error: 'blocked' }, 403);
    if (!inst.user_id) return reply({ error: 'account_key_required' }, 403);
    user = inst.user_id as string;
  } else {
    user = await sessionUserId();
    if (!user) return reply({ error: 'unauthorized' }, 401);
  }

  let blocks: string[] = [];
  let idem = '';
  try {
    const b = (await request.json()) as { blocks?: unknown; idem?: unknown };
    blocks = Array.isArray(b.blocks)
      ? b.blocks.map((c) => String(c).trim())
      : [];
    idem = String(b.idem ?? '');
  } catch {
    /* empty body */
  }
  blocks = [...new Set(blocks)];
  if (!blocks.length || blocks.length > 20 || !blocks.every(isBlockCode))
    return reply({ error: 'bad_blocks' }, 400);
  if (!IDEM_RE.test(idem)) return reply({ error: 'bad_idem' }, 400);

  try {
    const r = (await rpcCredit(db, 'report_order_create', {
      p_user: user,
      p_block_codes: blocks,
      p_idem: `${user}:${idem}`,
    })) as unknown as {
      ok: boolean;
      order_id?: string;
      charged?: number;
      balance?: number;
      need?: number;
      repeat?: boolean;
      free_repeat?: boolean;
      repeat_of?: string;
      error?: string;
    };
    if (!r.ok && r.error === 'bad_block_code')
      return reply({ error: 'bad_blocks' }, 400);
    if (!r.ok)
      return reply(
        { error: 'no_credits', balance: r.balance, need: r.need },
        402
      );
    return reply({
      orderId: r.order_id,
      charged: r.charged,
      balance: r.balance,
      repeat: r.repeat,
      freeRepeat: !!r.free_repeat,
      repeatOf: r.repeat_of ?? null,
    });
  } catch {
    return reply({ error: 'unavailable' }, 503);
  }
}
