/** @jest-environment node */
import { generateMetadata } from '@/app/[locale]/leads/page';

jest.mock('@/lib/leads/public-queries', () => ({
  listCatalogShowcaseLeads: jest.fn(),
}));

const meta = (locale: string, searchParams: Record<string, string> = {}) =>
  generateMetadata({
    params: Promise.resolve({ locale }),
    searchParams: Promise.resolve(searchParams),
  });

describe('catalogue pages: self-canonical from page 2 (ПОРЯДОЧЕК 10.12)', () => {
  it('page one keeps the plain catalogue address', async () => {
    for (const sp of [{}, { page: '1' }, { page: 'abc' }]) {
      const m = await meta('ru', sp);
      expect(m.alternates?.canonical).toBe('https://qaznedr.kz/ru/leads');
    }
  });

  it('page N points at itself, in every language, with its own title', async () => {
    for (const locale of ['ru', 'kz', 'en', 'zh']) {
      const m = await meta(locale, { page: '3', sort: 'new' });
      expect(m.alternates?.canonical).toBe(
        `https://qaznedr.kz/${locale}/leads?page=3`
      );
      const langs = m.alternates?.languages as Record<string, string>;
      expect(
        Object.values(langs).every((u) => u.endsWith('/leads?page=3'))
      ).toBe(true);
      expect(m.robots).toMatchObject({ index: true, follow: true });
      const page1 = await meta(locale);
      expect(JSON.stringify(m.title)).not.toBe(JSON.stringify(page1.title));
      expect(JSON.stringify(m.title)).toContain('3');
    }
  });
});
