import {
  GUIDE,
  INSIGHTS,
  findInsight,
  insightHref,
} from '@/lib/insights/registry';

describe('insightHref', () => {
  it('registers the gold map guide in all four languages', () => {
    expect(
      INSIGHTS.find((entry) => entry.slug === GUIDE.goldMap)
    ).toMatchObject({
      slug: 'gold-map-kazakhstan',
      category: 'geology',
      published: '2026-11-12',
      updated: '2026-11-12',
      legal: true,
      lawAsOf: '2026-11-12',
      locales: ['ru', 'en', 'zh', 'kz'],
    });
  });
  it('registers the placer gold guide in all four languages', () => {
    expect(
      INSIGHTS.find((entry) => entry.slug === GUIDE.placerGold)
    ).toMatchObject({
      slug: 'placer-gold-kazakhstan',
      category: 'geology',
      published: '2026-11-11',
      updated: '2026-11-11',
      legal: true,
      lawAsOf: '2026-11-11',
      locales: ['ru', 'en', 'zh', 'kz'],
    });
  });
  it('registers the area check guide in Russian and Kazakh only', () => {
    expect(
      INSIGHTS.find((entry) => entry.slug === GUIDE.checkArea)
    ).toMatchObject({
      slug: 'check-subsoil-area-kazakhstan',
      category: 'licensing',
      published: '2026-11-12',
      updated: '2026-11-12',
      legal: true,
      lawAsOf: '2026-11-12',
      locales: ['ru', 'kz'],
    });
    expect(insightHref('en', GUIDE.checkArea)).toBe(
      `/ru/insights/${GUIDE.checkArea}`
    );
    expect(insightHref('zh', GUIDE.checkArea)).toBe(
      `/ru/insights/${GUIDE.checkArea}`
    );
  });
  it('registers the licence cost guide in all four languages', () => {
    expect(
      INSIGHTS.find((entry) => entry.slug === GUIDE.licenceCosts)
    ).toMatchObject({
      slug: 'subsoil-licence-costs-kazakhstan',
      category: 'licensing',
      published: '2026-11-11',
      updated: '2026-11-11',
      legal: true,
      lawAsOf: '2026-11-11',
      locales: ['ru', 'en', 'zh', 'kz'],
    });
  });
  it('registers the artisanal equipment guide in Russian and Kazakh only', () => {
    expect(
      INSIGHTS.find((entry) => entry.slug === GUIDE.artisanalEquipment)
    ).toMatchObject({
      slug: 'artisanal-mining-equipment-kazakhstan',
      category: 'licensing',
      published: '2026-11-12',
      updated: '2026-11-12',
      legal: true,
      lawAsOf: '2026-11-12',
      locales: ['ru', 'kz'],
    });
    expect(insightHref('en', GUIDE.artisanalEquipment)).toBe(
      '/ru/insights/artisanal-mining-equipment-kazakhstan'
    );
    expect(insightHref('zh', GUIDE.artisanalEquipment)).toBe(
      '/ru/insights/artisanal-mining-equipment-kazakhstan'
    );
  });
  it('registers the gold licence comparison in all four languages', () => {
    expect(
      INSIGHTS.find((entry) => entry.slug === GUIDE.goldLicenceTypes)
    ).toMatchObject({
      slug: 'gold-licence-types-kazakhstan',
      category: 'licensing',
      published: '2026-10-20',
      updated: '2026-10-20',
      legal: true,
      lawAsOf: '2026-10-20',
      locales: ['ru', 'en', 'zh', 'kz'],
    });
  });
  it('registers the core drilling guide in all four languages', () => {
    expect(
      INSIGHTS.find((entry) => entry.slug === GUIDE.coreDrilling)
    ).toMatchObject({
      slug: 'core-drilling-geological-exploration',
      category: 'geology',
      published: '2026-09-29',
      updated: '2026-09-29',
      legal: false,
      locales: ['ru', 'en', 'zh', 'kz'],
    });
  });
  it('registers the map reading guide in all four languages', () => {
    expect(
      INSIGHTS.find((entry) => entry.slug === GUIDE.readGeologicalMap)
    ).toMatchObject({
      slug: 'how-to-read-geological-map',
      category: 'geology',
      published: '2026-10-20',
      updated: '2026-10-20',
      legal: false,
      locales: ['ru', 'en', 'zh', 'kz'],
    });
  });
  it('registers the East Kazakhstan gold data guide for all four languages', () => {
    expect(
      INSIGHTS.find((entry) => entry.slug === GUIDE.eastKazakhstanGoldMap)
    ).toMatchObject({
      slug: 'east-kazakhstan-gold-map-guide',
      category: 'geology',
      published: '2026-09-29',
      updated: '2026-09-29',
      legal: false,
      locales: ['ru', 'en', 'zh', 'kz'],
    });
  });
  it('publishes the geological data review in all four languages', () => {
    const entry = INSIGHTS.find(
      (guide) => guide.slug === GUIDE.geologicalDueDiligence
    );
    expect(entry).toMatchObject({ category: 'geology', legal: false });
    expect(entry?.locales).toEqual(['ru', 'en', 'zh', 'kz']);
  });

  it('links to the reader language when the guide is written in it', () => {
    expect(insightHref('en', GUIDE.rightsTransfer)).toBe(
      `/en/insights/${GUIDE.rightsTransfer}`
    );
    expect(insightHref('zh', GUIDE.foreignInvestor)).toBe(
      `/zh/insights/${GUIDE.foreignInvestor}`
    );
  });

  it('links kz readers to the translated guide (no 308 hop)', () => {
    for (const slug of Object.values(GUIDE)) {
      expect(insightHref('kz', slug)).toBe(`/kz/insights/${slug}`);
    }
  });
});

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

function isCalendarDate(value: string): boolean {
  if (!ISO_DAY.test(value)) return false;
  return new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;
}

// A day of slack: the machine clock may be in UTC while dates are local (+05).
const tomorrow = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);

describe.each(INSIGHTS.map((e) => [e.slug, e] as const))(
  '%s registry dates',
  (_slug, entry) => {
    it('are real calendar dates and not in the future', () => {
      for (const d of [entry.published, entry.updated, entry.lawAsOf]) {
        if (d === undefined) continue;
        expect(isCalendarDate(d)).toBe(true);
        expect(d <= tomorrow).toBe(true);
      }
    });

    it('update on or after publishing', () => {
      expect(entry.published <= entry.updated).toBe(true);
    });

    it('legal guides say when the rules were checked', () => {
      if (!entry.legal) return;
      expect(entry.lawAsOf).toBeDefined();
      expect(entry.published <= (entry.lawAsOf as string)).toBe(true);
    });
  }
);

it("gives a language its own dates without changing the others' dates", () => {
  const slug = 'solid-minerals-exploration-licence-kazakhstan';
  expect(findInsight(slug, 'ru')).toMatchObject({
    updated: '2026-12-28',
    lawAsOf: '2026-09-26',
  });
  for (const locale of ['en', 'zh', 'kz'] as const) {
    expect(findInsight(slug, locale)?.updated).toBe('2026-09-26');
  }
  expect(findInsight(slug)?.updated).toBe('2026-09-26');
});
