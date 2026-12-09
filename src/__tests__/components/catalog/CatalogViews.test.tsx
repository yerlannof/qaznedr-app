/** @jest-environment node */
import { renderToStaticMarkup } from 'react-dom/server';
import CatalogMap, {
  regionIdsOfShape,
  shapeOf,
} from '@/components/catalog/CatalogMap';
import CatalogTable from '@/components/catalog/CatalogTable';
import ViewToggle from '@/components/catalog/ViewToggle';
import type { CatalogItem } from '@/lib/catalog/types';

const name = (id: string) => `«${id}»`;

describe('CatalogMap (С1)', () => {
  const html = renderToStaticMarkup(
    <CatalogMap
      locale="ru"
      regionCounts={{ 'east-kz': 4, abai: 2, zhambyl: 1, kostanay: 0 }}
      selected={['zhambyl']}
      regionName={name}
      regionHref={(ids) => `/ru/leads?region=${ids.join(',')}&view=map`}
      zones={[{ center_lat: 49.9173, center_lon: 82.6137, radius_km: 25 }]}
    />
  );

  it('draws 2022 oblasts inside their old outline and links both ids', () => {
    expect(shapeOf('abai')).toBe('east-kz');
    expect(shapeOf('karagandy')).toBe('karagandy');
    expect(regionIdsOfShape('east-kz', ['east-kz', 'abai', 'zhambyl'])).toEqual(
      ['east-kz', 'abai']
    );
    expect(html).toContain('href="/ru/leads?region=east-kz,abai&amp;view=map"');
    expect(html).toContain('data-region="east-kz" data-count="6"');
  });

  it('links only oblasts that have objects; zero ones stay plain', () => {
    expect(html).not.toContain('region=kostanay');
    expect(html).toContain('data-region="kostanay" data-count="0"');
    expect(html).toContain('«zhambyl»: 1');
  });

  it('keeps the showcase contract: no points, labels or coordinates', () => {
    expect(html).not.toMatch(/<circle|<text|<image|<use /);
    expect(html).not.toContain('82.6137');
    expect(html).not.toContain('49.9173');
    expect(html.match(/data-zone/g)).toHaveLength(1);
  });
});

describe('CatalogTable (С1)', () => {
  const items: CatalogItem[] = [
    {
      kind: 'prospecting',
      code: 'QN-P07',
      path: '/prospecting/QN-P07',
      commodityGroup: 'metals_tpi',
      commodities: ['Au'],
      region: 'east-kz',
      stage: 'prospecting',
      hasInfrastructure: false,
      publishedAt: '2026-10-01',
      sortOrder: 7,
      areaHa: 4.96,
      validUntil: '2029-04-05',
    },
    {
      kind: 'find',
      code: 'QN-04',
      path: '/leads/QN-04',
      commodityGroup: 'metals_tpi',
      commodities: ['Cu', 'Mo'],
      region: null,
      stage: 'occurrence',
      hasInfrastructure: false,
      publishedAt: null,
      sortOrder: 0,
    },
  ];
  const html = renderToStaticMarkup(
    <CatalogTable
      items={items}
      locale="ru"
      mineralName={(c) => c.toLowerCase()}
      regionName={name}
    />
  );

  it('one row per object, code links to its page', () => {
    expect(html.match(/<tr/g)).toHaveLength(3);
    expect(html).toContain('href="/ru/prospecting/QN-P07"');
    expect(html).toContain('href="/ru/leads/QN-04"');
    expect(html).toContain('cu, mo');
    expect(html).toContain('4,96');
    expect(html).toContain('05.04.2029');
    expect(html).toContain('Шифр');
  });
});

describe('ViewToggle', () => {
  it('offers only the views it is given', () => {
    const two = renderToStaticMarkup(
      <ViewToggle locale="ru" view="grid" hrefs={{ grid: '/a', list: '/b' }} />
    );
    expect(two.match(/<a /g)).toHaveLength(2);
    const four = renderToStaticMarkup(
      <ViewToggle
        locale="en"
        view="map"
        hrefs={{ grid: '/a', list: '/b', table: '/c', map: '/d' }}
      />
    );
    expect(four.match(/<a /g)).toHaveLength(4);
    expect(four).toContain('aria-label="Table"');
    expect(four).toMatch(/aria-current="true"[^>]*aria-label="Map"/);
  });
});
