/** @jest-environment node */
jest.mock('server-only', () => ({}));
jest.mock('@/lib/leads/published', () => ({ loadPublishedLeads: jest.fn() }));
jest.mock('@/lib/supabase/server', () => ({
  createPublicClient: jest.fn(),
  createServiceClient: jest.fn(),
}));

import { createServiceClient } from '@/lib/supabase/server';
import { loadPublishedLeads } from '@/lib/leads/published';
import {
  getPublishedLeadByCode,
  isWithdrawnShowcase,
  listCatalogShowcaseLeads,
  listPublishedLeads,
} from '@/lib/leads/public-queries';

// In the delivered package order, as the shared list returns them.
const ROWS = [
  ['QN-1', 'Au', 'bedrock', 'FREE_COORD_VERIFIED', null, 5],
  ['QN-2', 'Au+Cu', 'bedrock', null, 7, null],
  ['QN-3', 'bauxite', 'other', 'OCCUPIED', 7, 5],
  ['QN-4', null, 'placer', 'free', 9, 9],
].map(([code, mineral, type, license_status, value, confidence], i) => ({
  code,
  mineral,
  type,
  license_status,
  fair_value_max_usd_m: value,
  confidence,
  region: i < 2 ? 'A' : 'B',
  tier: 'GOLD_V1',
  exclusivity: 'MASS',
}));

const serve = (rows: unknown[], live = true) =>
  (loadPublishedLeads as jest.Mock).mockResolvedValue({ rows, live });
const codes = async (f: Parameters<typeof listPublishedLeads>[0]) =>
  (await listPublishedLeads(f)).leads.map((l) => l.code);

beforeEach(() => serve(ROWS));

describe('listPublishedLeads', () => {
  it('keeps the delivered package order by default', async () => {
    expect(await codes({})).toEqual(['QN-1', 'QN-2', 'QN-3', 'QN-4']);
  });

  it('sorts highest first, empty last, equal values in package order', async () => {
    expect(await codes({ sort: 'value_desc' })).toEqual([
      'QN-4',
      'QN-2',
      'QN-3',
      'QN-1',
    ]);
    expect(await codes({ sort: 'confidence_desc' })).toEqual([
      'QN-4',
      'QN-1',
      'QN-3',
      'QN-2',
    ]);
    // Sorting never reorders the shared list for the next visitor.
    expect(await codes({})).toEqual(['QN-1', 'QN-2', 'QN-3', 'QN-4']);
  });

  it('selects a hub by its metals without substring false positives', async () => {
    expect(await codes({ mineral: 'gold' })).toEqual(['QN-1', 'QN-2']);
    expect(await codes({ mineral: 'bauxite' })).toEqual(['QN-3']);
  });

  it('filters by region, type and free rights', async () => {
    expect(await codes({ region: 'B' })).toEqual(['QN-3', 'QN-4']);
    expect(await codes({ type: 'placer' })).toEqual(['QN-4']);
    expect(await codes({ freeOnly: true })).toEqual(['QN-1', 'QN-4']);
  });

  it('pages without overlap and counts every match', async () => {
    const first = await listPublishedLeads({ limit: 3 });
    const second = await listPublishedLeads({ limit: 3, page: 2 });
    expect(first).toMatchObject({ total: 4, totalPages: 2, page: 1, limit: 3 });
    expect([...first.leads, ...second.leads].map((l) => l.code)).toEqual(
      ROWS.map((r) => r.code)
    );
  });

  it('caps the public page at 50 rows', async () => {
    serve(Array.from({ length: 61 }, (_, i) => ({ code: `QN-${i}` })));
    const { leads, total } = await listPublishedLeads({ limit: 500 });
    expect(leads).toHaveLength(50);
    expect(total).toBe(61);
    expect(await listCatalogShowcaseLeads()).toHaveLength(61);
  });

  it('keeps a successful empty catalogue valid and passes failures on', async () => {
    serve([]);
    expect(await listPublishedLeads()).toMatchObject({ leads: [], total: 0 });
    (loadPublishedLeads as jest.Mock).mockRejectedValue(
      new Error('Unable to load areas')
    );
    await expect(listPublishedLeads()).rejects.toThrow('Unable to load areas');
  });

  it('ships the showcase card with every public teaser row', () => {
    const { TEASER_COLUMNS } = jest.requireActual('@/lib/leads/types');
    expect(TEASER_COLUMNS.split(',')).toEqual(
      expect.arrayContaining(['showcase', 'sort_order'])
    );
  });
});

describe('getPublishedLeadByCode', () => {
  it('answers null (404) for a code that is not published', async () => {
    expect(await getPublishedLeadByCode('QN-2')).toMatchObject({
      code: 'QN-2',
    });
    expect(await getPublishedLeadByCode('QN-99')).toBeNull();
  });

  it('decides by the copy while the database is down', async () => {
    serve(ROWS, false);
    expect(await getPublishedLeadByCode('QN-2')).toMatchObject({
      code: 'QN-2',
    });
    expect(await getPublishedLeadByCode('QN-99')).toBeNull();
  });

  it('still fails when even the copy cannot be read', async () => {
    (loadPublishedLeads as jest.Mock).mockRejectedValue(
      new Error('Unable to load areas')
    );
    await expect(getPublishedLeadByCode('QN-2')).rejects.toThrow();
  });
});

describe('isWithdrawnShowcase', () => {
  const answer = (value: unknown) => {
    const b: Record<string, unknown> = {};
    for (const m of ['from', 'select', 'eq', 'not']) b[m] = () => b;
    b.maybeSingle = async () => value;
    (createServiceClient as jest.Mock).mockResolvedValue(b);
  };

  it('tells withdrawn from never published, and is false when it cannot know', async () => {
    answer({ data: { code: 'QN-77' }, error: null });
    expect(await isWithdrawnShowcase('QN-77')).toBe(true);
    answer({ data: null, error: null });
    expect(await isWithdrawnShowcase('QN-77')).toBe(false);
    answer({ data: null, error: { message: 'x' } });
    expect(await isWithdrawnShowcase('QN-77')).toBe(false);
    expect(await isWithdrawnShowcase('nope')).toBe(false);
  });
});
