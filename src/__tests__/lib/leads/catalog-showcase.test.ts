/** @jest-environment node */
jest.mock('server-only', () => ({}));

// A thenable query builder over N published rows that honours .range(),
// so the test sees exactly what PostgREST paging would return.
let total = 0;
let fail = false;
const makeBuilder = () => {
  let from = 0;
  let to = Number.MAX_SAFE_INTEGER;
  const b: Record<string, unknown> = {};
  for (const m of ['select', 'eq', 'order', 'in', 'ilike']) b[m] = () => b;
  b.range = (a: number, z: number) => {
    from = a;
    to = z;
    return b;
  };
  b.then = (resolve: (v: unknown) => void) => {
    if (fail)
      return resolve({ data: null, count: null, error: { message: 'x' } });
    const end = Math.min(to, total - 1);
    const data = [];
    for (let i = from; i <= end; i++) data.push({ code: `QN-${i + 1}` });
    resolve({ data, count: total, error: null });
  };
  return b;
};

jest.mock('@/lib/supabase/server', () => ({
  createPublicClient: () => ({ from: () => makeBuilder() }),
}));

import {
  listCatalogShowcaseLeads,
  listPublishedLeads,
} from '@/lib/leads/public-queries';

beforeEach(() => {
  fail = false;
});

describe('catalogue loads every published card (09.12: 61 published, 50 shown)', () => {
  it('returns all 61 rows', async () => {
    total = 61;
    const rows = await listCatalogShowcaseLeads();
    expect(rows).toHaveLength(61);
    expect(rows.at(-1)).toEqual({ code: 'QN-61' });
  });

  it('the public capped call stays at 50 — the old catalogue call was short', async () => {
    total = 61;
    const { leads, total: count } = await listPublishedLeads({ limit: 50 });
    expect(leads).toHaveLength(50);
    expect(count).toBe(61);
  });

  it('pages past 1000 rows without overlap', async () => {
    total = 1500;
    const rows = await listCatalogShowcaseLeads();
    expect(rows).toHaveLength(1500);
    expect(new Set(rows.map((r) => r.code)).size).toBe(1500);
  });

  it('throws instead of returning a partial catalogue', async () => {
    total = 61;
    fail = true;
    await expect(listCatalogShowcaseLeads()).rejects.toThrow(
      'Unable to load areas'
    );
  });
});
