import { randomBytes } from 'crypto';
import { billingDb, reply, sessionUserId } from '@/lib/billing/credits';
import { hashKey } from '@/lib/ext-block/rules';

export const dynamic = 'force-dynamic';

const MAX_ACTIVE = 2;

/** POST /api/billing/keys → {key}: a plugin key tied to the account. Shown once; only its hash is stored. */
export async function POST() {
  const user = await sessionUserId();
  if (!user) return reply({ error: 'unauthorized' }, 401);
  const db = billingDb();
  if (!db) return reply({ error: 'unavailable' }, 503);
  const { count } = await db
    .from('ext_installs')
    .select('key_hash', { count: 'exact', head: true })
    .eq('user_id', user)
    .is('blocked', null);
  if ((count ?? 0) >= MAX_ACTIVE)
    return reply({ error: 'too_many_keys', max: MAX_ACTIVE }, 409);
  const key = randomBytes(24).toString('base64url');
  const { error } = await db.from('ext_installs').insert({
    key_hash: hashKey(key),
    fp_hash: 'account',
    net_day: 'account',
    label: 'account',
    user_id: user,
  });
  if (error) return reply({ error: 'unavailable' }, 503);
  return reply({ key });
}

/** DELETE /api/billing/keys?id=<first 8 of the hash> — revoke one of the user's own keys, at once. */
export async function DELETE(request: Request) {
  const user = await sessionUserId();
  if (!user) return reply({ error: 'unauthorized' }, 401);
  const id = new URL(request.url).searchParams.get('id') ?? '';
  if (!/^[a-f0-9]{8}$/.test(id)) return reply({ error: 'bad_request' }, 400);
  const db = billingDb();
  if (!db) return reply({ error: 'unavailable' }, 503);
  const { data, error } = await db
    .from('ext_installs')
    .update({ blocked: 'revoked_by_user' })
    .eq('user_id', user)
    .like('key_hash', `${id}%`)
    .is('blocked', null)
    .select('key_hash');
  if (error) return reply({ error: 'unavailable' }, 503);
  return reply({ revoked: (data ?? []).length });
}
