import robots from '@/app/robots';
import sitemap from '@/app/sitemap';
import { loadPublishedLeads } from '@/lib/leads/published';
import { listActiveForSitemap } from '@/lib/equipment-listings/catalog-repository';

jest.mock('@/lib/equipment-listings/catalog-repository', () => ({
  listActiveForSitemap: jest.fn(),
}));
jest.mock('@/lib/equipment-listings/companies', () => ({
  listCompanies: jest.fn(async () => [
    { slug: 'bur-servis', updatedAt: '2026-10-16T08:00:00Z' },
  ]),
}));

// Unit tests exercise the loader on every call; Next owns persistence/ISR.
jest.mock('next/cache', () => ({
  unstable_cache: (fn: unknown) => fn,
}));

jest.mock('@/lib/leads/published', () => ({ loadPublishedLeads: jest.fn() }));

type Row = { code: string; mineral: string | null };
const published = (rows: Row[] = [{ code: 'AU-508A4C', mineral: 'Au' }]) =>
  (loadPublishedLeads as jest.Mock).mockResolvedValue({ rows, live: true });

describe('robots', () => {
  it('blocks private areas including /ru/dashboard without a trailing slash', () => {
    const r = robots();
    const rules = Array.isArray(r.rules) ? r.rules : [r.rules];
    const star = rules.find((x) => x.userAgent === '*');
    expect(star?.disallow).toEqual(
      expect.arrayContaining(['/*/dashboard', '/*/admin', '/api/'])
    );
    expect(r.sitemap).toBe('https://qaznedr.kz/sitemap.xml');
  });

  // Google/Yandex semantics: the longest matching rule wins, allow on a tie.
  // A trailing $ stays an end anchor, * matches any sequence.
  const toRegex = (rule: string) =>
    new RegExp(
      '^' + rule.replace(/[.+?^{}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')
    );
  const allowed = (
    rule: { allow?: string | string[]; disallow?: string | string[] },
    url: string
  ) => {
    const longest = (list: string | string[] = []) =>
      Math.max(
        -1,
        ...[list]
          .flat()
          .filter((r) => toRegex(r).test(url))
          .map((r) => r.length)
      );
    return longest(rule.allow) >= longest(rule.disallow);
  };

  it('lets crawlers fetch listing photos used in structured data, not the rest of /api/', () => {
    const r = robots();
    const rules = Array.isArray(r.rules) ? r.rules : [r.rules];
    const photo =
      '/api/equipment-catalog/00000000-0000-4000-8000-000000000001/images/00000000-0000-4000-8000-000000000002';
    for (const rule of rules) {
      expect(allowed(rule, photo)).toBe(true);
      expect(allowed(rule, '/api/equipment-catalog')).toBe(false);
      expect(
        allowed(
          rule,
          '/api/equipment-catalog/00000000-0000-4000-8000-000000000001'
        )
      ).toBe(false);
      expect(allowed(rule, '/api/leads?limit=50')).toBe(false);
      expect(allowed(rule, '/api/openapi.json')).toBe(true);
      expect(allowed(rule, '/ru/admin')).toBe(false);
      expect(allowed(rule, '/ru/leads')).toBe(true);
    }
  });
});

describe('sitemap', () => {
  beforeEach(() => published());

  it('lists public pages and lead teasers for every locale, no legacy routes', async () => {
    const urls = (await sitemap()).map((e) => e.url);
    expect(urls).toContain('https://qaznedr.kz/zh');
    expect(urls).toContain('https://qaznedr.kz/zh/leads/AU-508A4C');
    expect(urls).toContain('https://qaznedr.kz/en/contact');
    expect(urls).toContain('https://qaznedr.kz/kz/insights');
    expect(urls).toContain(
      'https://qaznedr.kz/zh/insights/reserve-classification-gkz-kazrc-jorc-gbt17766'
    );
    expect(urls).toContain(
      'https://qaznedr.kz/kz/insights/reserve-classification-gkz-kazrc-jorc-gbt17766'
    );
    expect(urls.some((u) => /\/(blog|education|knowledge|news)$/.test(u))).toBe(
      false
    );
    expect(urls.some((u) => /\/(listings|companies|map)(\/|$)/.test(u))).toBe(
      false
    );
  });

  it('rejects a failed read instead of replacing the sitemap with missing areas', async () => {
    (loadPublishedLeads as jest.Mock).mockRejectedValue(new Error('down'));
    await expect(sitemap()).rejects.toThrow('down');
  });

  it('gives guides hreflang only for their languages', async () => {
    const entry = (await sitemap()).find(
      (e) =>
        e.url ===
        'https://qaznedr.kz/en/insights/foreign-investor-subsoil-rights-kazakhstan'
    );
    expect(Object.keys(entry?.alternates?.languages ?? {})).toEqual([
      'ru',
      'en',
      'zh-CN',
      'kk',
      'x-default',
    ]);
  });

  it('lists every published card without asking our own live API', async () => {
    const originalFetch = global.fetch;
    global.fetch = jest.fn();
    published(
      Array.from({ length: 51 }, (_, i) => ({ code: `AU-${i}`, mineral: 'Au' }))
    );
    try {
      const entries = await sitemap();
      expect(entries.filter((e) => /\/leads\//.test(e.url))).toHaveLength(204);
      expect(global.fetch).not.toHaveBeenCalled();
    } finally {
      global.fetch = originalFetch;
    }
  });

  it('allows a genuinely empty public catalogue and recovers after an error', async () => {
    (loadPublishedLeads as jest.Mock)
      .mockRejectedValueOnce(new Error('temporary'))
      .mockResolvedValueOnce({ rows: [], live: true });
    await expect(sitemap()).rejects.toThrow();
    const entries = await sitemap();
    expect(entries.some((e) => e.url === 'https://qaznedr.kz/zh/leads')).toBe(
      true
    );
    expect(entries.some((e) => /\/leads\//.test(e.url))).toBe(false);
  });

  it('lists only mineral hubs that have published cards', async () => {
    published([
      { code: 'QN-04', mineral: 'Au+Zn' },
      { code: 'QN-17', mineral: 'Pb' },
      { code: 'QN-101', mineral: 'coal' },
      { code: 'QN-300', mineral: null },
    ]);
    const urls = (await sitemap()).map((e) => e.url);
    for (const locale of ['ru', 'kz', 'en', 'zh']) {
      expect(urls).toContain(`https://qaznedr.kz/${locale}/minerals/gold`);
      expect(urls).toContain(`https://qaznedr.kz/${locale}/minerals/lead-zinc`);
    }
    expect(
      urls.filter((u) =>
        /\/minerals\/(copper|molybdenum|tungsten|iron)$/.test(u)
      )
    ).toEqual([]);
  });

  it('lists no mineral hub for an empty catalogue', async () => {
    published([]);
    const urls = (await sitemap()).map((e) => e.url);
    expect(urls.some((u) => u.includes('/minerals/'))).toBe(false);
    expect(urls).toContain('https://qaznedr.kz/ru/leads');
  });

  it('omits invented modification dates but keeps recorded article dates', async () => {
    const entries = await sitemap();
    expect(
      entries.find((e) => e.url === 'https://qaznedr.kz/zh')?.lastModified
    ).toBeUndefined();
    expect(
      entries.find((e) => e.url.endsWith('/leads/AU-508A4C'))?.lastModified
    ).toBeUndefined();
    expect(
      entries.find((e) => e.url.includes('/insights/'))?.lastModified
    ).toBeInstanceOf(Date);
  });

  describe('equipment catalogue', () => {
    const listingId = '00000000-0000-4000-8000-000000000001';
    afterEach(() => {
      delete process.env.EQUIPMENT_MARKETPLACE_ENABLED;
      delete process.env.EQUIPMENT_CATALOG_ENABLED;
    });

    it('stays out of the sitemap until launch', async () => {
      const urls = (await sitemap()).map((e) => e.url);
      expect(urls.some((u) => u.includes('/equipment'))).toBe(false);
      expect(listActiveForSitemap).not.toHaveBeenCalled();
    });

    it('lists the catalogue and published listings once enabled', async () => {
      process.env.EQUIPMENT_MARKETPLACE_ENABLED = 'true';
      process.env.EQUIPMENT_CATALOG_ENABLED = 'true';
      (listActiveForSitemap as jest.Mock).mockResolvedValue([
        { id: listingId, updatedAt: '2026-10-16T08:00:00Z' },
      ]);
      const entries = await sitemap();
      const urls = entries.map((e) => e.url);
      expect(urls).toContain('https://qaznedr.kz/kz/equipment');
      const entry = entries.find(
        (e) => e.url === `https://qaznedr.kz/ru/equipment/${listingId}`
      );
      expect(entry?.lastModified).toEqual(new Date('2026-10-16T08:00:00Z'));
    });

    it('lists each listing and company once, under its original language', async () => {
      process.env.EQUIPMENT_MARKETPLACE_ENABLED = 'true';
      process.env.EQUIPMENT_CATALOG_ENABLED = 'true';
      const englishId = '00000000-0000-4000-8000-000000000002';
      (listActiveForSitemap as jest.Mock).mockResolvedValue([
        { id: listingId, updatedAt: '2026-10-16T08:00:00Z' },
        {
          id: englishId,
          updatedAt: '2026-10-17T08:00:00Z',
          sourceLanguage: 'en',
        },
      ]);
      const entries = (await sitemap()).filter((e) =>
        e.url.includes('/equipment/')
      );
      expect(entries.map((e) => e.url).sort()).toEqual(
        [
          'https://qaznedr.kz/ru/equipment/company/bur-servis',
          `https://qaznedr.kz/ru/equipment/${listingId}`,
          `https://qaznedr.kz/en/equipment/${englishId}`,
        ].sort()
      );
      // No hreflang: the other locale URLs are untranslated copies.
      for (const entry of entries) expect(entry.alternates).toBeUndefined();
      // The catalogue itself is translated and keeps all four languages.
      const catalogue = (await sitemap()).filter((e) =>
        /\/equipment$/.test(e.url)
      );
      expect(catalogue).toHaveLength(4);
      expect(
        Object.keys(catalogue[0].alternates?.languages ?? {})
      ).toHaveLength(5);
    });

    it('fails instead of serving a partial list', async () => {
      process.env.EQUIPMENT_MARKETPLACE_ENABLED = 'true';
      process.env.EQUIPMENT_CATALOG_ENABLED = 'true';
      (listActiveForSitemap as jest.Mock).mockRejectedValue(new Error('down'));
      await expect(sitemap()).rejects.toThrow('down');
      // Except in a build: it has no previous sitemap to keep.
      process.env.NEXT_PHASE = 'phase-production-build';
      jest.spyOn(console, 'error').mockImplementationOnce(() => undefined);
      try {
        const urls = (await sitemap()).map((e) => e.url);
        expect(urls).toContain('https://qaznedr.kz/ru/equipment');
        expect(urls).toContain('https://qaznedr.kz/ru/leads/AU-508A4C');
        expect(urls.some((u) => u.includes(listingId))).toBe(false);
      } finally {
        delete process.env.NEXT_PHASE;
      }
    });
  });
});
