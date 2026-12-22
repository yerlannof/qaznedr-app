/** @jest-environment node */
import { createCipheriv, createHmac, randomBytes } from 'crypto';
import { gzipSync } from 'zlib';

jest.mock('server-only', () => ({}));

const SECRET = 'test-secret';
const MIN = 60_000;
const T0 = 1_800_000_000_000; // start of a 3-minute window

/** Same format as the geobase script site_leads_copy.py. */
function pack(rows: unknown[], secret = SECRET): string {
  const key = createHmac('sha256', secret).update('leads-copy-v1').digest();
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', key, iv);
  const body = Buffer.concat([
    c.update(gzipSync(JSON.stringify(rows))),
    c.final(),
  ]);
  return Buffer.concat([iv, body, c.getAuthTag()]).toString('base64');
}

// A thenable query builder over N published rows that honours .range(),
// so the test sees exactly what PostgREST paging would return.
let total = 0;
let extra: Record<string, unknown> = {};
let mode: 'ok' | 'error' | 'hang' = 'ok';
let reads = 0;
const makeBuilder = () => {
  let from = 0;
  let to = Number.MAX_SAFE_INTEGER;
  const b: Record<string, unknown> = {};
  for (const m of ['select', 'eq', 'order']) b[m] = () => b;
  b.range = (a: number, z: number) => {
    from = a;
    to = z;
    return b;
  };
  b.then = (resolve: (v: unknown) => void) => {
    reads++;
    if (mode === 'hang') return;
    if (mode === 'error')
      return resolve({ data: null, error: { message: 'private detail' } });
    const data = [];
    for (let i = from; i <= Math.min(to, total - 1); i++)
      data.push({ code: `QN-${i + 1}`, ...extra });
    resolve({ data, error: null });
  };
  return b;
};

type Mod = typeof import('@/lib/leads/published');
/** A fresh server instance; `shared` stands for the platform cache. */
let shared: Map<string, unknown>;
function instance(copy: unknown[] = [{ code: 'COPY-1' }]): Mod {
  jest.resetModules();
  jest.doMock('next/cache', () => ({
    unstable_cache: (fn: () => Promise<unknown>, key: string[]) => async () => {
      const k = key.join('|');
      if (!shared.has(k)) shared.set(k, await fn());
      return shared.get(k);
    },
  }));
  jest.doMock('@/lib/supabase/server', () => ({
    createPublicClient: () => ({ from: () => makeBuilder() }),
  }));
  jest.doMock('@/data/scans/index.json', () => ({
    scans: { 'v1/img/QN-10_1.webp': 'aaaaaaaaaaaa' },
  }));
  jest.doMock('@/data/leads-copy.json', () => ({ data: pack(copy) }));
  return require('@/lib/leads/published');
}

beforeEach(() => {
  shared = new Map();
  total = 61;
  extra = {};
  mode = 'ok';
  reads = 0;
  process.env.SUPABASE_SERVICE_ROLE_KEY = SECRET;
  jest.spyOn(console, 'error').mockImplementation(() => undefined);
});
afterEach(() => jest.restoreAllMocks());

describe('one shared list instead of a read per view', () => {
  it('reads the database once per window for all views and instances', async () => {
    const a = instance();
    for (let i = 0; i < 100; i++) await a.loadPublishedLeads(T0 + i);
    const { rows, live } = await instance().loadPublishedLeads(T0 + 2 * MIN);
    expect(reads).toBe(1);
    expect(live).toBe(true);
    expect(rows).toHaveLength(61);
  });

  it('drops a withdrawn card in the next window, never serving the old list', async () => {
    const a = instance();
    await a.loadPublishedLeads(T0);
    total = 60;
    expect((await a.loadPublishedLeads(T0 + 3 * MIN - 1)).rows).toHaveLength(
      61
    );
    expect((await a.loadPublishedLeads(T0 + 3 * MIN)).rows).toHaveLength(60);
  });

  it('lists no scan the build does not ship, first read or repeated', async () => {
    const store =
      'https://abc.supabase.co/storage/v1/object/public/showcase/v1/img';
    const shipped = { url: `${store}/QN-10_1.webp`, v: 'aaaaaaaaaaaa' };
    const withdrawn = { url: `${store}/QN-10_2.webp`, v: 'bbbbbbbbbbbb' };
    total = 1;
    extra = { showcase: { images: [shipped, withdrawn] } };
    const a = instance();
    for (const now of [T0, T0 + 1]) {
      const { rows, live } = await a.loadPublishedLeads(now);
      expect(live).toBe(true);
      expect(rows[0].showcase.images).toEqual([shipped]);
    }
  });

  it('pages past 1000 rows without overlap', async () => {
    total = 1500;
    const { rows } = await instance().loadPublishedLeads(T0);
    expect(new Set(rows.map((r) => r.code)).size).toBe(1500);
  });
});

describe('the database does not answer (21.12.2026)', () => {
  it('a fresh instance serves the shipped copy and marks it as not live', async () => {
    mode = 'error';
    expect(await instance().loadPublishedLeads(T0)).toEqual({
      rows: [{ code: 'COPY-1' }],
      live: false,
    });
  });

  it('a running instance keeps its own last list, which is newer', async () => {
    const a = instance();
    await a.loadPublishedLeads(T0);
    mode = 'error';
    const { rows, live } = await a.loadPublishedLeads(T0 + 5 * MIN);
    expect(live).toBe(false);
    expect(rows).toHaveLength(61);
  });

  it('keeps only the scans shipped with the build, and everything else', async () => {
    mode = 'error';
    const store =
      'https://abc.supabase.co/storage/v1/object/public/showcase/v1/img';
    const shipped = { url: `${store}/QN-10_1.webp`, v: 'aaaaaaaaaaaa' };
    const images = [
      shipped,
      { url: `${store}/QN-10_1.webp`, v: 'bbbbbbbbbbbb' }, // replaced since
      { url: `${store}/QN-10_2.webp`, v: 'aaaaaaaaaaaa' }, // not in the copy
      { url: 'https://example.com/a.webp', v: 'aaaaaaaaaaaa' },
      null,
    ];
    const showcase = { card_id: 'QN-10', images, facts: 1 };
    const a = instance([
      { code: 'QN-10', showcase },
      { code: 'QN-11', showcase: { facts: 2 } },
      { code: 'AU-1' },
    ]);
    expect((await a.loadPublishedLeads(T0)).rows).toEqual([
      { code: 'QN-10', showcase: { ...showcase, images: [shipped] } },
      { code: 'QN-11', showcase: { facts: 2, images: [] } },
      { code: 'AU-1' },
    ]);
  });

  it('asks a failing database at most every 30 seconds and recovers by itself', async () => {
    const a = instance();
    mode = 'error';
    await a.loadPublishedLeads(T0);
    await a.loadPublishedLeads(T0 + 29_000);
    expect(reads).toBe(1);
    mode = 'ok';
    expect((await a.loadPublishedLeads(T0 + 30_000)).live).toBe(true);
  });

  it('does not keep the visitor waiting for a hanging database', async () => {
    jest.useFakeTimers();
    try {
      mode = 'hang';
      const pending = instance().loadPublishedLeads(T0);
      await jest.advanceTimersByTimeAsync(5_000);
      expect((await pending).live).toBe(false);
    } finally {
      jest.useRealTimers();
    }
  });

  it('throws rather than inventing an empty catalogue when the copy cannot be read', async () => {
    mode = 'error';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'other-key';
    await expect(instance().loadPublishedLeads(T0)).rejects.toThrow();
    process.env.SUPABASE_SERVICE_ROLE_KEY = '';
    await expect(instance().loadPublishedLeads(T0)).rejects.toThrow(
      'Unable to load areas'
    );
  });
});

it('the shipped file is encrypted: the public repository shows no card text', () => {
  const file = jest.requireActual('@/data/leads-copy.json');
  expect(Object.keys(file).sort()).toEqual(['at', 'count', 'data']);
  expect(file.count).toBeGreaterThan(0);
  const raw = Buffer.from(file.data, 'base64');
  expect(raw.includes(Buffer.from([0x1f, 0x8b, 0x08]))).toBe(false);
  expect(raw.toString('latin1')).not.toContain('showcase');
});
