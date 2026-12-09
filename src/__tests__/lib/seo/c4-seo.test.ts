import { clampDescription } from '@/lib/seo/clamp';
import { showcaseSeoText } from '@/lib/seo/showcase-seo';
import { leadJsonLd } from '@/lib/seo/lead-jsonld';
import { articleJsonLd } from '@/lib/seo/article-jsonld';
import { ORG_ID } from '@/lib/seo/site';
import { fakeShowcase } from '../../mocks/showcase-fixture';

describe('С4 SEO', () => {
  it('clampDescription keeps short text and cuts long text at a word with an ellipsis', () => {
    expect(clampDescription('  Короткое   описание ')).toBe(
      'Короткое описание'
    );
    const long = 'слово '.repeat(60);
    const out = clampDescription(long);
    expect(out.length).toBeLessThanOrEqual(200);
    expect(out.endsWith('слово…')).toBe(true);
  });

  it('a long showcase headline is shortened, the oblast and the card code stay', () => {
    const card = {
      ...fakeShowcase,
      rights: { checked_at: fakeShowcase.rights.checked_at },
      headline: {
        ru: 'Запасы категорий А+В+С1 (советский подсчёт) '.repeat(8),
      },
    };
    const { description } = showcaseSeoText(card, 'ru');
    expect(description.length).toBeLessThanOrEqual(200);
    expect(description).toMatch(
      /…\s*Карагандинская область\. Карточка QN-99\.$/
    );
    expect(description).not.toMatch(/…\./);
  });

  it('a find Place names its oblast and card code, never coordinates', () => {
    const { place } = leadJsonLd(
      {
        code: 'QN-99',
        mineral: 'Au',
        region: null,
        license_status: null,
        last_verified: null,
      },
      'ru',
      { title: 't', description: 'd' },
      { name: 'Карагандинская область', path: '/leads?region=karagandy' }
    );
    expect(place).toMatchObject({
      identifier: 'QN-99',
      containedInPlace: {
        '@type': 'AdministrativeArea',
        name: 'Карагандинская область',
        containedInPlace: { '@type': 'Country', name: 'Kazakhstan' },
      },
    });
    expect(JSON.stringify(place)).not.toMatch(/latitude|longitude|geo/i);
  });

  it('articles name the holding by the shared organisation id with its logo', () => {
    const { article } = articleJsonLd({
      locale: 'en',
      slug: 'x',
      title: 'T',
      description: 'D',
      published: '2026-09-28',
      updated: '2026-09-29',
    } as Parameters<typeof articleJsonLd>[0]);
    expect(article.publisher).toMatchObject({
      '@id': ORG_ID,
      logo: expect.any(String),
    });
    expect(article.author).toMatchObject({ '@id': ORG_ID });
  });
});
