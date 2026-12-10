/** @jest-environment node */
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import LeadsCatalogPage from '@/app/[locale]/leads/page';
import { listPublicPlots } from '@/lib/prospecting/plots';
import { listPublishedOffers } from '@/lib/offers';
import { getServerTranslation } from '@/lib/i18n/translations';
import { listCatalogShowcaseLeads } from '@/lib/leads/public-queries';
import { CATALOG_PAGE_SIZE } from '@/lib/catalog/filter';

jest.mock('@/lib/leads/public-queries', () => ({
  listCatalogShowcaseLeads: jest.fn(),
}));
jest.mock('@/components/layouts/Navigation', () => () => null);
jest.mock('@/components/layouts/Footer', () => () => null);
jest.mock('@/components/catalog/CatalogFilters', () => ({
  __esModule: true,
  default: () => null,
  SortSelect: () => null,
}));
jest.mock('@/components/cards/LeadCard', () => ({
  __esModule: true,
  default: ({ lead }: { lead: { code: string } }) => (
    <article>{lead.code}</article>
  ),
}));

const render = async (
  locale: string,
  searchParams: Record<string, string> = {}
) =>
  renderToStaticMarkup(
    await LeadsCatalogPage({
      params: Promise.resolve({ locale }),
      searchParams: Promise.resolve(searchParams),
    })
  );

const schemaOf = (html: string) => {
  const m = html.match(/<script type="application\/ld\+json">(.*?)<\/script>/);
  expect(m).not.toBeNull();
  return JSON.parse(m![1]);
};

beforeEach(() => (listCatalogShowcaseLeads as jest.Mock).mockResolvedValue([]));

it('lists the asset for sale with a localized CollectionPage schema', async () => {
  const html = await render('en');
  const { t } = getServerTranslation('en');
  expect(html).toContain('QN-A01');
  expect(html).toContain('/en/offers/QN-A01');
  expect(html).toContain('/en/minerals/copper');
  expect(html).not.toContain('<main');
  expect(schemaOf(html)).toMatchObject({
    '@type': 'CollectionPage',
    name: t('catalog.title'),
    url: 'https://qaznedr.kz/en/leads',
    inLanguage: 'en',
    mainEntity: { '@type': 'ItemList' },
  });
  const list = schemaOf(html).mainEntity.itemListElement;
  expect(list.map((e: { url: string }) => e.url)).toContain(
    'https://qaznedr.kz/en/offers/QN-A01'
  );
  expect(list.map((e: { url: string }) => e.url)).toContain(
    'https://qaznedr.kz/en/offers/QN-A02'
  );
  expect(list).toHaveLength(
    listPublishedOffers().length + listPublicPlots().length
  );
});

it('lists artisanal-mining plots as their own kind', async () => {
  const html = await render('ru', { kind: 'prospecting' });
  const urls = schemaOf(html).mainEntity.itemListElement.map(
    (e: { url: string }) => e.url
  );
  expect(urls).toHaveLength(listPublicPlots().length);
  expect(urls).toContain('https://qaznedr.kz/ru/prospecting/QN-P07');
  expect(html).toContain('href="/ru/prospecting/QN-P07"');
  expect(html).not.toContain('QN-A01');
});

it('never renders unrelated legacy rows next to filtered results', async () => {
  (listCatalogShowcaseLeads as jest.Mock).mockResolvedValue([
    { code: 'CU-42' },
  ]);
  // Legacy rows close the last page of the paged cards view (audit 10.12).
  const lastPage = String(
    Math.max(
      1,
      Math.ceil(
        (listPublishedOffers().length + listPublicPlots().length) /
          CATALOG_PAGE_SIZE
      )
    )
  );
  expect(await render('ru', { page: lastPage })).toContain('CU-42');
  expect(await render('ru', { kind: 'asset' })).not.toContain('CU-42');
});

const legacyRows = [{ code: 'CU-42' }, { code: 'AU-43' }];
const locales = ['ru', 'kz', 'en', 'zh'];
const views = ['grid', 'list'];

describe.each(locales.flatMap((locale) => views.map((view) => [locale, view])))(
  'legacy catalogue rows in %s, %s view',
  (locale, view) => {
    beforeEach(() => {
      (listCatalogShowcaseLeads as jest.Mock).mockResolvedValue(legacyRows);
    });

    it.each([{}, { kind: 'find' }, { sort: 'area_desc' }])(
      'includes visible rows in the count and JSON-LD for %j',
      async (facets) => {
        const unifiedCount =
          'kind' in facets
            ? 0
            : listPublishedOffers().length + listPublicPlots().length;
        const page = String(
          Math.max(1, Math.ceil(unifiedCount / CATALOG_PAGE_SIZE))
        );
        const html = await render(locale, { ...facets, view, page });
        const list = schemaOf(html).mainEntity.itemListElement;
        const { t } = getServerTranslation(locale as 'ru' | 'kz' | 'en' | 'zh');
        const count = unifiedCount + legacyRows.length;
        const shown = t('catalog.shown', { count });
        expect(html).toContain(`class="sr-only">${shown}</h2>`);
        expect(html).toContain(`<span>${shown}</span>`);
        expect(html).toContain('>CU-42</article>');
        expect(html).toContain('>AU-43</article>');
        expect(list.map((item: { position: number }) => item.position)).toEqual(
          Array.from({ length: count }, (_, index) => index + 1)
        );
        expect(list.slice(-2).map((item: { url: string }) => item.url)).toEqual(
          [
            `https://qaznedr.kz/${locale}/leads/CU-42`,
            `https://qaznedr.kz/${locale}/leads/AU-43`,
          ]
        );
      }
    );

    it.each([{}, { kind: 'asset' }])(
      'keeps the find tab and legacy count for %j',
      async (facets) => {
        const html = await render(locale, { ...facets, view });
        const href = `/${locale}/leads?kind=find${view === 'list' ? '&amp;view=list' : ''}`;
        const tab = [
          ...html.matchAll(/<a[^>]*href="([^"]+)"[^>]*>(.*?)<\/a>/g),
        ].find((match) => match[1] === href);
        expect(tab).toBeDefined();
        expect(tab![2]).toContain(
          `<span class="text-sm opacity-70">${legacyRows.length}</span>`
        );
      }
    );

    it.each([
      { commodity: 'Au' },
      { region: 'zhetysu' },
      { stage: 'occurrence' },
      { infra: '1' },
      { group: 'metals_tpi' },
    ])('excludes legacy rows with find and facet %j', async (facet) => {
      const html = await render(locale, { kind: 'find', ...facet, view });
      expect(html).not.toContain('>CU-42</article>');
      expect(html).not.toContain('>AU-43</article>');
      const list = schemaOf(html).mainEntity.itemListElement;
      expect(list).toEqual([]);
      const { t } = getServerTranslation(locale as 'ru' | 'kz' | 'en' | 'zh');
      const shown = t('catalog.shown', { count: 0 });
      expect(html).toContain(`class="sr-only">${shown}</h2>`);
      expect(html).toContain(`<span>${shown}</span>`);
    });

    it('excludes legacy rows when a facet is selected without a kind', async () => {
      const html = await render(locale, { commodity: 'Au', view });
      expect(html).not.toContain('>CU-42</article>');
      expect(html).not.toContain('>AU-43</article>');
      const list = schemaOf(html).mainEntity.itemListElement;
      expect(list).toHaveLength(listPublicPlots().length + 1);
      expect(
        list.every((item: { url: string }) => !item.url.endsWith('CU-42'))
      ).toBe(true);
      const { t } = getServerTranslation(locale as 'ru' | 'kz' | 'en' | 'zh');
      const shown = t('catalog.shown', { count: list.length });
      expect(html).toContain(`class="sr-only">${shown}</h2>`);
      expect(html).toContain(`<span>${shown}</span>`);
    });
  }
);

it('does not count or expose an invalid showcase as a legacy row', async () => {
  (listCatalogShowcaseLeads as jest.Mock).mockResolvedValue([
    ...legacyRows,
    { code: 'QN-99', showcase: {} },
  ]);
  const html = await render('ru');
  const list = schemaOf(html).mainEntity.itemListElement;
  expect(html).not.toContain('>QN-99</article>');
  expect(html).not.toContain('/ru/leads/QN-99');
  expect(list).toHaveLength(
    listPublishedOffers().length + listPublicPlots().length + legacyRows.length
  );
  expect(html).toContain(
    `class="sr-only">${getServerTranslation('ru').t('catalog.shown', { count: list.length })}</h2>`
  );
});

it('shows an honest empty state and an empty ItemList when filters match nothing', async () => {
  const html = await render('ru', { kind: 'find' });
  expect(html).toContain('Сбросить фильтры');
  expect(html).toContain('/ru/contact');
  expect(html).not.toContain('сообщим, когда');
  expect(schemaOf(html).mainEntity.itemListElement).toEqual([]);
});

it('keeps old metal-hub links working and offers to remove the filter', async () => {
  const html = await render('ru', { mineral: 'copper' });
  expect(html).not.toContain('QN-A01');
  expect(html).toContain('Убрать фильтр: Медь');
});

it('shows cards by default and the long list on ?view=list', async () => {
  const grid = await render('ru', { kind: 'prospecting' });
  expect(grid).toContain('Не верифицировано');
  expect(grid).toMatch(
    /aria-current="true"[^>]*aria-label="Карточки"|aria-label="Карточки"[^>]*aria-current="true"/
  );
  expect(grid).toContain('href="/ru/leads?kind=prospecting&amp;view=list"');
  const list = await render('ru', { kind: 'prospecting', view: 'list' });
  expect(list).not.toContain('Не верифицировано');
  expect(list).toContain('Работа на участке по договору с держателем лицензии');
});

it('explains «Не верифицировано» once above the cards and uses plain group and tab names (audit п.7)', async () => {
  const grid = await render('ru');
  const note = 'Отметка «Не верифицировано» на карточке значит одно';
  expect(grid.split(note)).toHaveLength(2);
  expect(grid).toContain('data-section="unverified-note"');
  // Group labels only: sellers' own offer texts keep their wording.
  expect(grid).not.toMatch(/(Металлы|Уголь) \(ТПИ\)|Стройматериалы \(ОПИ\)/);
  for (const locale of ['ru', 'kz', 'en', 'zh']) {
    const { t } = getServerTranslation(locale);
    for (const g of ['metals_tpi', 'opi', 'coal'])
      expect(t(`catalog.groups.${g}`)).not.toMatch(/[(（]/);
    expect(t('catalog.kinds.find')).not.toMatch(/Наши|Our|Біздің/);
  }
  expect(grid).not.toContain('Наши находки');
  const list = await render('ru', { view: 'list' });
  expect(list).not.toContain(note);
  const zh = await render('zh');
  expect(zh).toContain('卡片上的“未核验”标记仅表示');
});

it('puts one h2 over the results and the cards under it as h3, in the grid and the list (audit P2)', async () => {
  for (const view of [undefined, 'list'] as const) {
    const html = await render('ru', view ? { view } : {});
    const results = html.slice(
      html.indexOf('aria-labelledby="catalog-results"')
    );
    expect(results).toMatch(/<h2 id="catalog-results"[^>]*>Показано/);
    expect(results.split('<h2').length - 1).toBe(1);
    expect(results.split('<h3').length - 1).toBeGreaterThan(0);
  }
});

it('renders every published card, not the public 50-row cap (09.12: 61)', async () => {
  const rows = Array.from({ length: 61 }, (_, i) => ({ code: `CU-${i + 1}` }));
  (listCatalogShowcaseLeads as jest.Mock).mockResolvedValue(rows);
  // Paged since 10.12: every card is in the JSON-LD and reachable by the pager.
  const first = await render('ru');
  const urls = schemaOf(first).mainEntity.itemListElement.map(
    (item: { url: string }) => item.url
  );
  for (const { code } of rows)
    expect(urls).toContain(`https://qaznedr.kz/ru/leads/${code}`);
  const last = await render('ru', { page: '999' });
  for (const { code } of rows) expect(last).toContain(`>${code}</article>`);
});

describe('paged cards view (design audit 10.12)', () => {
  beforeEach(() => {
    (listCatalogShowcaseLeads as jest.Mock).mockResolvedValue([]);
  });
  const total = () => listPublishedOffers().length + listPublicPlots().length;

  it('ships one page of cards with a pager, keeps the full JSON-LD', async () => {
    if (total() <= CATALOG_PAGE_SIZE) return;
    const html = await render('ru');
    const pages = Math.ceil(total() / CATALOG_PAGE_SIZE);
    expect(html).toContain('aria-label="Страницы витрины"');
    expect(html).toContain(`href="/ru/leads?page=2"`);
    expect(html).toContain(`aria-label="Страница ${pages} из ${pages}"`);
    expect(schemaOf(html).mainEntity.itemListElement).toHaveLength(total());
    const all = await render('ru', { view: 'table' });
    expect(html.length).toBeLessThan(all.length * 2);
  });

  it('clamps a page past the end and drops the pager for table view', async () => {
    const far = await render('ru', { page: '999' });
    const last = await render('ru', {
      page: String(Math.max(1, Math.ceil(total() / CATALOG_PAGE_SIZE))),
    });
    expect(far).toBe(last);
    expect(await render('ru', { view: 'table', page: '2' })).not.toContain(
      'aria-label="Страницы витрины"'
    );
  });
});
