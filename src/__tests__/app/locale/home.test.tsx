/** @jest-environment node */
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import Home from '@/app/[locale]/page';
import { translate } from '@/lib/i18n/translations';
import { showcaseMediaUrl } from '@/lib/media/showcase-url';
jest.mock('@/lib/leads/home', () => ({
  loadHomeSnapshot: jest
    .fn()
    .mockResolvedValue({ stats: null, leads: [], coal: 0 }),
}));
jest.mock('@/components/layouts/Navigation', () => () => null);
jest.mock('@/components/layouts/Footer', () => () => null);
jest.mock('@/hooks/useTranslation', () => ({
  useTranslation: () => ({
    locale: 'ru',
    t: (key: string) => translate('ru', key),
  }),
}));

it.each(['ru', 'kz', 'en', 'zh'])(
  'server-renders the %s home with localized guide and contact links',
  async (locale) => {
    const html = renderToStaticMarkup(
      await Home({ params: Promise.resolve({ locale }) })
    );
    const scripts = [
      ...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g),
    ];
    const organization = scripts
      .map((match) => JSON.parse(match[1]))
      .find((schema) => schema['@type'] === 'Organization');
    expect(organization.sameAs).toEqual([
      'https://www.instagram.com/qaznedr.kz/',
    ]);
    // Approved square brand mark (A3 master), 180 px PNG.
    expect(organization.logo).toBe(
      'https://qaznedr.kz/brand/apple-touch-icon.png'
    );
    expect(html.match(/<h1\b/g)).toHaveLength(1);
    expect(html).toContain(translate(locale, 'portal.headlineLine1'));
    expect(html).toContain(
      `/${locale}/insights/foreign-investor-subsoil-rights-kazakhstan`
    );
    expect(html).toContain(`/${locale}/contact`);
    expect(html).toContain('7');
    expect(html).not.toMatch(/>31<|>9</);
    // Design audit 10.12 п.5: the face is the product — no generated aerial
    // loop or still under the headline, no «Иллюстрация» label in the hero.
    expect(html).not.toContain('<video');
    expect(html).not.toContain('hero-ridges');
    const hero = html.slice(
      html.indexOf('class="home-hero"'),
      html.indexOf('</section>', html.indexOf('class="home-hero"'))
    );
    expect(hero).not.toContain(translate(locale, 'homeV2.illustration'));
    // …and none further down either: the team and closing bands and the
    // service tiles are plain since the same step (no scene photos at all).
    // Erlan 11.12: the metal tiles carry Nano Banana 3 illustrations with the
    // «Иллюстрация» label; still no old Higgsfield scenes on the home page.
    expect(html).not.toMatch(/\/brand\/photo\/(?!nb3\/)/);
    expect(html).not.toMatch(/brand%2Fphoto%2F(?!nb3)/);
    expect(html).toContain(encodeURIComponent('/brand/photo/nb3/specimen-'));
    expect(html).toContain(`>${translate(locale, 'homeV2.illustration')}<`);
    expect(html.match(/photo-band-plain/g)).toHaveLength(2);
    // Step 4: real photographs of published offers, linked to their pages,
    // with the sellers' credit — the same files the offer pages show.
    const field = html.slice(html.indexOf('data-section="field-photos"'));
    expect(field).toContain('src="/offers/QN-A01/');
    expect(field).toContain(`href="/${locale}/offers/QN-A01"`);
    expect(field).toContain(translate(locale, 'homeV2.fieldPhotosCredit'));
  }
);

it('puts the first featured card in the hero and links metals into the catalogue (audit п.5)', async () => {
  const { loadHomeSnapshot } = jest.requireMock('@/lib/leads/home');
  const { fakeShowcase } = jest.requireActual('../../mocks/showcase-fixture');
  const card = {
    ...fakeShowcase,
    featured: { rank: 1, fact: fakeShowcase.headline },
  };
  loadHomeSnapshot.mockResolvedValueOnce({
    stats: { total: 61, regions: 9 },
    leads: [{ code: card.card_id, region: 'ВКО', showcase: card }],
    coal: 4,
    minerals: {
      gold: 12,
      copper: 0,
      'lead-zinc': 3,
      molybdenum: 0,
      tungsten: 0,
      iron: 1,
    },
    fragments: [
      {
        ...card.images[0],
        code: 'QN-TEST-F',
        commodity: card.commodity,
        commodity_ru: card.commodity_ru,
      },
    ],
  });
  const html = renderToStaticMarkup(
    await Home({ params: Promise.resolve({ locale: 'ru' }) })
  );
  const heroStart = html.indexOf('class="home-hero"');
  const hero = html.slice(heroStart, html.indexOf('</section>', heroStart));
  expect(hero).toContain('data-hero="specimen"');
  expect(hero).toContain(card.card_id);
  // The crop is linked through our domain, not supabase.co (CN/RU buyers).
  expect(hero).toContain(
    `${showcaseMediaUrl(card.images[0].url)}?v=${card.images[0].v}`
  );
  expect(hero).not.toContain('supabase.co');
  expect(hero).toContain(translate('ru', 'homeV2.specimenNote'));
  expect(hero).toContain('<svg');
  expect(hero).toContain(`href="/ru/leads/${card.card_id}"`);
  // The hero card is not repeated in the grid below.
  expect(html.split(`href="/ru/leads/${card.card_id}"`).length - 1).toBe(1);
  // Metals: links with the catalogue count; empty metals are left out.
  expect(html).toContain('href="/ru/leads?mineral=gold"');
  expect(html).toContain('В каталоге: 12');
  expect(html).not.toContain('href="/ru/leads?mineral=copper"');
  expect(html).toContain('href="/ru/leads?commodity=coal"');
  // Step 4: real report fragments under the metal tiles, uncropped, each
  // linked to its card.
  const frag = html.slice(html.indexOf('data-section="report-fragments"'));
  expect(frag).toContain(`${card.images[0].url}?v=${card.images[0].v}`);
  expect(frag).toContain('href="/ru/leads/QN-TEST-F"');
  expect(frag).toContain(translate('ru', 'homeV2.fragmentsTitle'));
});

it('a featured card without a scan: no image and no promise of a scan in the hero', async () => {
  const { loadHomeSnapshot } = jest.requireMock('@/lib/leads/home');
  const { fakeShowcase } = jest.requireActual('../../mocks/showcase-fixture');
  const card = {
    ...fakeShowcase,
    images: [],
    featured: { rank: 1, fact: fakeShowcase.headline },
  };
  loadHomeSnapshot.mockResolvedValueOnce({
    stats: null,
    leads: [{ code: card.card_id, region: 'ВКО', showcase: card }],
    coal: 0,
  });
  const html = renderToStaticMarkup(
    await Home({ params: Promise.resolve({ locale: 'ru' }) })
  );
  const heroStart = html.indexOf('class="home-hero"');
  const hero = html.slice(heroStart, html.indexOf('</section>', heroStart));
  expect(hero).toContain('data-hero="specimen"');
  expect(hero).not.toContain('<img');
  expect(hero).toContain('<svg');
  expect(hero).toContain(translate('ru', 'homeV2.specimenNoteNoScan'));
  expect(hero).not.toContain(translate('ru', 'homeV2.specimenNote'));
});

it('keeps the photo-tile rules the catalogue and equipment tiles rely on (lost once with the hero media, 10.12)', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const css = require('fs').readFileSync(
    require('path').join(process.cwd(), 'src/styles/globals.css'),
    'utf8'
  );
  expect(css).toMatch(
    /\.photo-tile \{\s*position: relative;\s*overflow: hidden;/
  );
});
