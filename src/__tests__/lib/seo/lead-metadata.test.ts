import {
  leadMineralName,
  leadRegionName,
  leadSeoText,
} from '@/lib/seo/lead-metadata';

const lead = {
  code: 'AU-508A4C',
  mineral: 'Au',
  region: 'Жамбылская',
  license_status: 'FREE_COORD_VERIFIED_2026',
};

describe('lead SEO text', () => {
  it('builds a Chinese title without Cyrillic', () => {
    const { title } = leadSeoText(lead, 'zh');
    expect(title).toBe('哈萨克斯坦江布尔州金矿区 AU-508A4C');
    expect(title).not.toMatch(/[А-Яа-яЁё]/);
  });

  it('builds ru and en titles', () => {
    expect(leadSeoText(lead, 'ru').title).toBe(
      'Золото — участок AU-508A4C, Жамбылская область, Казахстан'
    );
    expect(leadSeoText(lead, 'en').title).toBe(
      'Gold Exploration Area AU-508A4C, Zhambyl, Kazakhstan'
    );
  });

  it('resolves region spellings used by the leads export', () => {
    expect(leadRegionName('ВКО', 'en')).toBe('East Kazakhstan');
    expect(leadRegionName('Семипалатинская/Абайская', 'zh')).toBe('阿拜州');
    expect(leadRegionName('Костанай', 'kz')).toBe('Қостанай');
    expect(leadRegionName('Жетысуская', 'en')).toBe('Zhetysu');
  });

  it('never leaks an unknown Russian region into zh/en', () => {
    const x = { ...lead, region: 'Центральный Казахстан' };
    expect(leadSeoText(x, 'zh').title).toBe('哈萨克斯坦金矿区 AU-508A4C');
    expect(leadSeoText(x, 'en').title).toBe(
      'Gold Exploration Area AU-508A4C, Kazakhstan'
    );
  });

  it('describes geology and says nothing about rights, whatever the status', () => {
    for (const locale of ['ru', 'kz', 'en', 'zh'] as const) {
      const texts = ['FREE_CONFIRMED', 'PENDING', null].map(
        (license_status) =>
          leadSeoText({ ...lead, license_status }, locale).description
      );
      expect(new Set(texts).size).toBe(1);
      expect(texts[0]).toContain(lead.code);
      expect(texts[0]).not.toMatch(
        /свобод|проверк|\bfree\b|our check|лицензиядан|тексеру|未设|核查/i
      );
    }
    expect(leadSeoText(lead, 'ru').description).toMatch(
      /Геология изучена нашими геологами/
    );
  });

  it('handles compound and annotated commodity values from the registry', () => {
    expect(leadMineralName('Pb-Zn', 'zh')).toBe('铅锌');
    expect(leadMineralName('Pb-Zn', 'ru')).toBe('Свинец-цинк');
    expect(leadMineralName('Au+Cu', 'en')).toBe('Gold-Copper');
    expect(leadMineralName('Au россыпь', 'ru')).toBe('Золото');
  });

  it('names graphite from the other-minerals showcase package', () => {
    expect(leadMineralName('graphite', 'ru')).toBe('Графит');
    expect(leadMineralName('graphite', 'kz')).toBe('Графит');
    expect(leadMineralName('graphite', 'en')).toBe('Graphite');
    expect(leadMineralName('graphite', 'zh')).toBe('石墨');
  });

  it('names beryllium and phosphorite from the other-minerals showcase package', () => {
    expect(leadMineralName('Be', 'ru')).toBe('Бериллий');
    expect(leadMineralName('Be', 'zh')).toBe('铍');
    expect(leadMineralName('phosphorite', 'ru')).toBe('Фосфориты');
    expect(leadMineralName('phosphorite', 'en')).toBe('Phosphorite');
    expect(leadMineralName('phosphorite', 'zh')).toBe('磷块岩');
  });

  it('names cobalt and antimony instead of the raw symbols', () => {
    expect(leadMineralName('Co', 'ru')).toBe('Кобальт');
    expect(leadMineralName('Sb', 'ru')).toBe('Сурьма');
    expect(leadMineralName('Sb', 'zh')).toBe('锑');
  });

  it('names niobium and tantalum instead of the raw symbols', () => {
    for (const [code, names] of [
      ['Nb', ['Ниобий', 'Ниобий', 'Niobium', '铌']],
      ['Ta', ['Тантал', 'Тантал', 'Tantalum', '钽']],
    ] as const) {
      (['ru', 'kz', 'en', 'zh'] as const).forEach((locale, i) =>
        expect(leadMineralName(code, locale)).toBe(names[i])
      );
    }
    expect(leadMineralName('Nb-Ta', 'ru')).toBe('Ниобий-тантал');
  });

  it('falls back to the raw mineral code and tolerates nulls', () => {
    expect(leadMineralName('REE', 'en')).toBe('REE');
    expect(() =>
      leadSeoText(
        { code: 'AU-1', mineral: null, region: null, license_status: null },
        'zh'
      )
    ).not.toThrow();
  });
});

it('never claims ownership', () => {
  const { description } = leadSeoText(
    { code: 'AU-9', mineral: 'Au', region: null, license_status: 'PENDING' },
    'en'
  );
  expect(description).not.toMatch(/portfolio/i);
});
