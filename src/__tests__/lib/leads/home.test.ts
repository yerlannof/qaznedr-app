/** @jest-environment node */
jest.mock('server-only', () => ({}));
jest.mock('@/lib/leads/public-queries', () => ({
  listPublishedLeads: jest.fn(),
}));
import { listPublishedLeads } from '@/lib/leads/public-queries';
import { loadHomeSnapshot } from '@/lib/leads/home';
import { fakeShowcase } from '../../mocks/showcase-fixture';
import { filterCatalog, parseCatalogParams } from '@/lib/catalog/filter';
import { fromAssetOffer } from '@/lib/catalog/sources/offers';
import { fromProspectingPlot } from '@/lib/catalog/sources/prospecting';
import { listPublishedOffers } from '@/lib/offers';
import { listPublicPlots } from '@/lib/prospecting/plots';
const read = listPublishedLeads as jest.Mock;
let epoch = 100000;
beforeEach(() => {
  read.mockReset();
  epoch += 1000000;
  jest.spyOn(Date, 'now').mockReturnValue(epoch);
});
afterEach(() => jest.restoreAllMocks());
it('counts all pages and exposes only two featured teasers', async () => {
  const first = Array.from({ length: 50 }, (_, i) => ({
    code: `AU-${i}`,
    region: 'Костанайская',
  }));
  read
    .mockResolvedValueOnce({ leads: first, total: 51 })
    .mockResolvedValueOnce({
      leads: [{ code: 'CU-51', region: 'ВКО' }],
      total: 51,
    });
  const result = await loadHomeSnapshot();
  expect(result.stats).toEqual({ total: 51, regions: 2 });
  expect(result.leads).toEqual(first.slice(0, 2));
  expect(read).toHaveBeenNthCalledWith(2, { page: 2, limit: 50 });
});
it('keeps a real zero distinct from unavailable statistics', async () => {
  read.mockResolvedValue({ leads: [], total: 0 });
  expect(await loadHomeSnapshot()).toEqual({
    stats: { total: 0, regions: 0 },
    leads: [],
    coal: 0,
    fragments: [],
    minerals: expect.any(Object),
  });
});
it('hides partial data and invented fallback counts when any page fails', async () => {
  read
    .mockResolvedValueOnce({
      leads: [{ code: 'AU-1', region: 'ВКО' }],
      total: 51,
    })
    .mockRejectedValueOnce(new Error('offline'));
  expect(await loadHomeSnapshot()).toEqual({
    stats: null,
    leads: [],
    coal: 0,
    minerals: {},
  });
});

it('reuses only a complete successful snapshot for one minute', async () => {
  read.mockResolvedValue({ leads: [], total: 0 });
  await loadHomeSnapshot();
  await loadHomeSnapshot();
  expect(read).toHaveBeenCalledTimes(1);
  jest.spyOn(Date, 'now').mockReturnValue(epoch + 60001);
  await loadHomeSnapshot();
  expect(read).toHaveBeenCalledTimes(2);
});
it('retries immediately after unavailable data instead of caching failure', async () => {
  read
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValueOnce({ leads: [], total: 0 });
  expect((await loadHomeSnapshot()).stats).toBeNull();
  expect((await loadHomeSnapshot()).stats).toEqual({ total: 0, regions: 0 });
});

describe('featured showcase teasers', () => {
  const { fakeShowcase } = jest.requireActual('../../mocks/showcase-fixture');
  const card = (code: string, featured?: number) => ({
    code,
    region: 'Карагандинская',
    showcase: {
      ...fakeShowcase,
      card_id: code,
      ...(featured
        ? { featured: { rank: featured, fact: { ru: 'Оговорка' } } }
        : {}),
    },
  });

  it('shows only cards the geobase marked as featured, in their rank', async () => {
    read.mockResolvedValue({
      leads: [card('QN-01'), card('QN-02', 2), card('QN-03', 1)],
      total: 3,
    });
    const result = await loadHomeSnapshot();
    expect(result.leads.map((l) => l.code)).toEqual(['QN-03', 'QN-02']);
  });

  it('shows no teaser rather than an unmarked card', async () => {
    read.mockResolvedValue({ leads: [card('QN-01')], total: 1 });
    expect((await loadHomeSnapshot()).leads).toEqual([]);
  });
});

it('never falls back to legacy teasers for an unparsable showcase row', async () => {
  read.mockResolvedValue({
    leads: [
      { code: 'QN-01', region: 'Карагандинская', showcase: { broken: true } },
    ],
    total: 1,
  });
  expect((await loadHomeSnapshot()).leads).toEqual([]);
});

it('counts each metal hub the way /leads?mineral=<slug> lists it (audit п.5)', async () => {
  // card_id is tied to the image paths in the fixture: vary commodity only.
  const gold = { ...fakeShowcase, commodity: ['Au'] };
  const goldCopper = { ...fakeShowcase, commodity: ['Au', 'Cu'] };
  const coal = { ...fakeShowcase, commodity: ['coal'] };
  const rows = [gold, goldCopper, coal].map((card, i) => ({
    code: `QN-99-${i}`,
    region: 'ВКО',
    showcase: card,
  }));
  read.mockResolvedValue({ leads: rows, total: 3 });
  const snap = await loadHomeSnapshot();
  const extra = (slug: string) =>
    filterCatalog(
      [
        ...listPublishedOffers().map(fromAssetOffer),
        ...listPublicPlots().map(fromProspectingPlot),
      ],
      parseCatalogParams({ mineral: slug })
    ).length;
  expect(snap.minerals!.gold).toBe(2 + extra('gold'));
  expect(snap.minerals!.copper).toBe(1 + extra('copper'));
  expect(snap.minerals!.tungsten).toBe(extra('tungsten'));
  expect(snap.coal).toBe(1);
});

it('report fragments: one per first commodity, the hero card out, at most three (audit п.5, step 4)', async () => {
  const hero = {
    ...fakeShowcase,
    commodity: ['Pb'],
    featured: { rank: 1, fact: fakeShowcase.headline },
  };
  const kinds = [['Au'], ['Au', 'Cu'], ['Cu'], ['coal'], ['W'], ['Mo']];
  const rows = [
    hero,
    ...kinds.map((commodity) => ({ ...fakeShowcase, commodity })),
  ].map((card, i) => ({ code: `QN-99-${i}`, region: 'ВКО', showcase: card }));
  rows.push({
    code: 'QN-99-x',
    region: 'ВКО',
    showcase: { ...fakeShowcase, commodity: ['Fe'], images: [] },
  });
  read.mockResolvedValue({ leads: rows, total: rows.length });
  const snap = await loadHomeSnapshot();
  expect(snap.fragments!.map((f) => f.commodity[0])).toEqual([
    'Au',
    'Cu',
    'coal',
  ]);
  expect(snap.fragments![0].url).toBe('/media/showcase/v1/img/QN-98_1.webp');
});
