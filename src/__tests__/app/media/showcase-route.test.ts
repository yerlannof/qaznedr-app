/** @jest-environment node */
import { createCipheriv, createHash, createHmac, randomBytes } from 'crypto';
import fs from 'fs';
import path from 'path';

jest.mock('server-only', () => ({}));
jest.mock('fs/promises', () => ({ readFile: jest.fn() }));

const SECRET = 'test-secret';
const SCAN = Buffer.from('RIFF----WEBPVP8 made-up scan');
const V = createHash('sha256').update(SCAN).digest('hex').slice(0, 12);
jest.mock('@/data/scans/index.json', () => ({
  scans: { 'v1/img/QN-10_1.webp': '__V__' },
}));

/** Same format as the geobase script site_leads_copy.py. */
function seal(body: Buffer, secret = SECRET): Buffer {
  const key = createHmac('sha256', secret).update('showcase-scans-v1').digest();
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', key, iv);
  return Buffer.concat([iv, c.update(body), c.final(), c.getAuthTag()]);
}

import { readFile } from 'fs/promises';
import index from '@/data/scans/index.json';
import { GET } from '@/app/media/showcase/[...path]/route';

const get = (p: string) =>
  GET(new Request('https://qaznedr.kz/x'), {
    params: Promise.resolve({ path: p.split('/') }),
  });
const upstream = jest.fn();

beforeEach(() => {
  (index.scans as Record<string, string>)['v1/img/QN-10_1.webp'] = V;
  process.env.SUPABASE_SERVICE_ROLE_KEY = SECRET;
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://abc.supabase.co';
  global.fetch = upstream as unknown as typeof fetch;
  upstream.mockReset();
  (readFile as jest.Mock).mockReset().mockResolvedValue(seal(SCAN));
});

const restricted = () => new Response('restricted', { status: 402 });

it('serves the storage object while the storage answers, not the copy', async () => {
  upstream.mockResolvedValue(new Response('live bytes'));
  const res = await get('v1/img/QN-10_1.webp');
  expect(await res.text()).toBe('live bytes');
  expect(readFile).not.toHaveBeenCalled();
});

it('serves the shipped copy of a listed scan the storage does not have', async () => {
  for (const status of [400, 404]) {
    upstream.mockResolvedValue(new Response('', { status }));
    const res = await get('v1/img/QN-10_1.webp');
    expect(res.status).toBe(200);
    expect(Buffer.from(await res.arrayBuffer()).equals(SCAN)).toBe(true);
  }
});

it('answers an uncached 404 when neither the storage nor the build has a listed scan', async () => {
  for (const status of [400, 404]) {
    upstream.mockResolvedValue(new Response('', { status }));
    for (const broken of [
      () => (readFile as jest.Mock).mockRejectedValue(new Error('ENOENT')),
      () =>
        (readFile as jest.Mock).mockResolvedValue(seal(Buffer.from('other'))),
    ]) {
      broken();
      const res = await get('v1/img/QN-10_1.webp');
      expect(res.status).toBe(404);
      expect(res.headers.get('cache-control')).toBe('no-store');
    }
  }
});

it('answers 404 for a withdrawn scan the storage still has, without asking it', async () => {
  upstream.mockImplementation(async () => new Response('withdrawn bytes'));
  for (const p of ['v1/img/QN-99_1.webp', 'constructor.webp']) {
    const res = await get(p);
    expect(res.status).toBe(404);
    expect(res.headers.get('cache-control')).toBe('no-store');
    expect(await res.text()).toBe('Not found');
  }
  expect(upstream).not.toHaveBeenCalled();
});

it('serves the shipped copy when the storage is closed or silent', async () => {
  for (const down of [
    () => upstream.mockImplementation(async () => restricted()),
    () => upstream.mockRejectedValue(new Error('timeout')),
  ]) {
    down();
    const res = await get('v1/img/QN-10_1.webp');
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('image/webp');
    expect(Buffer.from(await res.arrayBuffer()).equals(SCAN)).toBe(true);
  }
});

it('answers an uncached 502 when there is no readable copy', async () => {
  upstream.mockImplementation(async () => restricted());
  const fails = async () => {
    const res = await get('v1/img/QN-10_1.webp');
    expect(res.status).toBe(502);
    expect(res.headers.get('cache-control')).toBe('no-store');
  };
  (readFile as jest.Mock).mockResolvedValue(seal(SCAN, 'other-key'));
  await fails();
  (readFile as jest.Mock).mockResolvedValue(seal(Buffer.from('other scan')));
  await fails(); // not the bytes the card names
  (readFile as jest.Mock).mockRejectedValue(new Error('ENOENT'));
  await fails();
});

it('the shipped files are encrypted and complete', () => {
  const dir = path.join(process.cwd(), 'src/data/scans');
  const { scans } = JSON.parse(
    fs.readFileSync(path.join(dir, 'index.json'), 'utf8')
  ) as { scans: Record<string, string> };
  const files = fs.readdirSync(dir).filter((f) => f !== 'index.json');
  expect(files.sort()).toEqual(
    Array.from(new Set(Object.values(scans)))
      .map((v) => `${v}.bin`)
      .sort()
  );
  for (const f of files) {
    const raw = fs.readFileSync(path.join(dir, f)).toString('latin1');
    expect(raw.includes('WEBP') || raw.includes('RIFF')).toBe(false);
  }
});
