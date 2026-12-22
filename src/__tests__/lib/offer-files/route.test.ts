/** @jest-environment node */
jest.mock('@/lib/offer-files/store', () => ({
  loadManifest: jest.fn(),
  notFound: () => new Response('Not found', { status: 404 }),
  redirectToFile: jest.fn(
    async () =>
      new Response(null, {
        status: 302,
        headers: { Location: 'https://storage.test/list.pdf' },
      })
  ),
}));

import { GET } from '@/app/offer/[doc]/route';
import { GET as getShort } from '@/app/offer/route';
import { loadManifest } from '@/lib/offer-files/store';

const get = (doc: string) =>
  GET(new Request(`https://x.test/offer/${doc}`), {
    params: Promise.resolve({ doc }),
  });
const stored = (version?: string) =>
  (loadManifest as jest.Mock).mockResolvedValue({
    db: {},
    manifest: { docs: version ? { ru: { version } } : {} },
  });

describe('GET /offer/[doc]', () => {
  it.each(['ru', 'en', 'zh'])(
    'opens the %s catalogue while the storage is closed',
    async (doc) => {
      (loadManifest as jest.Mock).mockResolvedValue(null);
      const res = await get(doc);
      expect(res.status).toBe(302);
      expect(res.headers.get('location')).toBe(`/${doc}/leads`);
      expect(res.headers.get('x-robots-tag')).toContain('noindex');
      expect(res.headers.get('cache-control')).toContain('no-store');
    }
  );

  it('does not bring the retired list back when the storage reopens', async () => {
    stored('v6.7');
    expect((await get('ru')).headers.get('location')).toBe('/ru/leads');
  });

  it('serves a newer list, and the catalogue for a language it lacks', async () => {
    stored('v7.0');
    expect((await get('ru')).headers.get('location')).toContain('list.pdf');
    expect((await get('en')).headers.get('location')).toBe('/en/leads');
  });

  it('is a 404 for any other name', async () => {
    (loadManifest as jest.Mock).mockResolvedValue(null);
    expect((await get('de')).status).toBe(404);
  });
});

describe('GET /offer', () => {
  it('leads to the Russian link', () => {
    const res = getShort();
    expect(res.status).toBe(302);
    expect(res.headers.get('location')).toBe('/offer/ru');
    expect(res.headers.get('x-robots-tag')).toContain('noindex');
  });
});
