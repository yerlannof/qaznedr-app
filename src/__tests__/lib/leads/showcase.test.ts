import {
  parseShowcase,
  pickText,
  pickList,
  splitHeadline,
  glueCjkNames,
  glueUnits,
  formatRightsDate,
} from '@/lib/leads/showcase';

const valid = {
  package: 'qaznedr-showcase-v1',
  card_id: 'QN-98',
  commodity: ['Cu'],
  oblast: { ru: 'Павлодарская область', en: 'Pavlodar Region' },
  zone: { center_lat: 49.0, center_lon: 72.0, radius_km: 50 },
  headline: { ru: 'Среднее содержание: медь 0,50 %' },
  headline_type: 'average',
  object_type: { ru: 'рудопроявление' },
  facts: { ru: ['Первый факт', 'Второй факт'], en: ['First fact'] },
  source: { ru: 'Источник: фондовый геологический отчёт' },
  images: [
    {
      url: 'https://example.supabase.co/storage/v1/object/public/showcase/v1/img/QN-98_1.webp',
      caption: { ru: 'Фрагмент архивного отчёта, названия скрыты' },
      width: 1500,
      height: 300,
      v: 'cccccccccccc',
    },
  ],
  rights: {
    status: { ru: 'Свободен (наша проверка по карте)' },
    checked_at: '2026-09-28',
  },
  whatsapp_text: {
    ru: 'Здравствуйте! Интересует карточка QN-98 с сайта qaznedr.kz.',
  },
};

describe('parseShowcase', () => {
  it('accepts a complete card', () => {
    expect(parseShowcase(valid)?.card_id).toBe('QN-98');
  });

  it('accepts a card without public rights text but still needs the check date', () => {
    const noText = { ...valid, rights: { checked_at: '2026-11-14' } };
    expect(parseShowcase(noText)?.rights.status).toBeUndefined();
    expect(parseShowcase({ ...valid, rights: {} })).toBeNull();
  });

  it('rejects missing data instead of rendering a partial card', () => {
    expect(parseShowcase(null)).toBeNull();
    expect(parseShowcase({ ...valid, headline_type: 'grade' })).toBeNull();
    expect(
      parseShowcase({ ...valid, zone: { center_lat: 49, center_lon: 72 } })
    ).toBeNull();
    expect(
      parseShowcase({ ...valid, rights: { status: { ru: 'x' } } })
    ).toBeNull();
    expect(
      parseShowcase({ ...valid, headline: { en: 'no russian source' } })
    ).toBeNull();
  });

  it('rejects image dimensions that cannot reserve space', () => {
    const bad = { ...valid, images: [{ ...valid.images[0], width: 0 }] };
    expect(parseShowcase(bad)).toBeNull();
  });
});

describe('localized values', () => {
  it('uses the locale text when present', () => {
    expect(pickText(valid.oblast, 'en')).toEqual({
      text: 'Pavlodar Region',
      lang: undefined,
    });
  });

  it('falls back to Russian and marks the language', () => {
    expect(pickText(valid.oblast, 'zh')).toEqual({
      text: 'Павлодарская область',
      lang: 'ru',
    });
  });

  it('never mixes a partial translated fact list with the source list', () => {
    expect(pickList(valid.facts, 'en')).toEqual({
      items: ['Первый факт', 'Второй факт'],
      lang: 'ru',
    });
    expect(pickList({ ru: ['a', 'b'], kz: ['а', 'б'] }, 'kz')).toEqual({
      items: ['а', 'б'],
      lang: undefined,
    });
  });
});

describe('splitHeadline', () => {
  it('keeps every word: type before the first colon, value after it', () => {
    expect(
      splitHeadline('Максимум в отдельной пробе: золото до 9,9 г/т')
    ).toEqual({
      type: 'Максимум в отдельной пробе:',
      value: 'золото до 9,9\u00a0г/т',
    });
  });

  it('handles the full-width Chinese colon', () => {
    expect(splitHeadline('单个样品最高值：金 最高 9.9 克/吨')).toEqual({
      type: '单个样品最高值：',
      value: '金 最高\u00a09.9\u00a0克/吨',
    });
  });

  it('leaves a headline without a colon whole', () => {
    expect(splitHeadline('медь 0,50 %')).toEqual({
      type: '',
      value: 'медь 0,50\u00a0%',
    });
  });
});

it('prints the rights date as DD.MM.YYYY, and in Chinese as Y年M月D日', () => {
  for (const locale of ['ru', 'kz', 'en'] as const) {
    expect(formatRightsDate('2026-09-28', locale)).toBe('28.09.2026');
  }
  expect(formatRightsDate('2026-09-28', 'zh')).toBe('2026年9月28日');
  expect(formatRightsDate('2026-10-20', 'zh')).toBe('2026年10月20日');
});

describe('fail-closed showcase rows', () => {
  const { isShowcaseRow, apiTeaser } = jest.requireActual(
    '@/lib/leads/showcase'
  );

  it('treats any row carrying a showcase value as a showcase row, even if invalid', () => {
    expect(isShowcaseRow({ showcase: { broken: true } })).toBe(true);
    expect(isShowcaseRow({ showcase: null })).toBe(false);
    expect(isShowcaseRow({})).toBe(false);
  });

  it('keeps zone centres, rights and check dates out of the public API', () => {
    const row = {
      code: 'QN-98',
      map_centroid: { lat: 49, lon: 72 },
      license_status: 'FREE_SHOWCASE_CHECKED',
      last_verified: '2026-12-16',
      showcase: { ...valid, card_id: 'QN-98' },
    };
    const out = apiTeaser(row);
    expect(row.showcase.rights.checked_at).toBeTruthy();
    expect(JSON.stringify(out)).not.toMatch(
      /license_status|last_verified|rights|checked_at/
    );
    expect(out.map_centroid).toBeNull();
    expect(out.showcase.zone).toBeUndefined();
    expect(out.showcase.headline).toEqual(valid.headline);
    expect(row.showcase.zone).toBeDefined();
    const legacy = {
      code: 'AU-1',
      map_centroid: null,
      license_status: 'FREE',
      last_verified: '2026-05-14',
      showcase: null,
    };
    expect(apiTeaser(legacy)).toEqual({
      code: 'AU-1',
      map_centroid: null,
      showcase: null,
    });
  });
});

describe('commodity labels', () => {
  const { commodityLabel } = jest.requireActual('@/lib/leads/showcase');
  it('uses the delivered Russian label and never lowercases unknown codes', () => {
    // Hf has no name in the dictionary (Sb got one on 18.11, Nb/Ta on 09.12).
    expect(commodityLabel(['Au', 'Hf'], 'en')).toBe('Gold, Hf');
    expect(commodityLabel(['Be', 'Nb', 'Ta'], 'en')).toBe(
      'Beryllium, niobium, tantalum'
    );
    expect(commodityLabel(['Be', 'Nb', 'Ta'], 'zh')).toBe('铍、铌、钽');
    expect(commodityLabel(['Au', 'Cu'], 'ru', 'Золото, медь')).toBe(
      'Золото, медь'
    );
  });
});

it('accepts optional satellite lines', () => {
  const card = parseShowcase({
    ...valid,
    satellite: { ru: ['Снимок ASTER: у точки признаки изменения'] },
  });
  expect(card?.satellite?.ru).toHaveLength(1);
});

describe('glueUnits', () => {
  it('glues a number to its unit and leaves every other space alone', () => {
    expect(glueUnits('свинец 2,6 %, цинк 0,09 %, серебро 3 г/т')).toBe(
      'свинец 2,6\u00a0%, цинк 0,09\u00a0%, серебро 3\u00a0г/т'
    );
    expect(glueUnits('gold 1.2 g/t over 3 m')).toBe(
      'gold 1.2\u00a0g/t over 3 m'
    );
    expect(glueUnits('3 г/тонну')).toBe('3 г/тонну');
    expect(glueUnits('глубина 20 м')).toBe('глубина 20 м');
  });
});

describe('glueCjkNames', () => {
  it('keeps a Chinese metal with its number and leaves other text alone (п.7б)', () => {
    expect(glueCjkNames('铅 2.6 %，锌 0.09 %，银 3 g/t')).toBe(
      '铅\u00a02.6 %，锌\u00a00.09 %，银\u00a03 g/t'
    );
    expect(glueCjkNames('свинец 2,6 %')).toBe('свинец 2,6 %');
    expect(glueCjkNames('深度 2–4 m')).toBe('深度\u00a02–4 m');
    expect(splitHeadline('平均值：铅 2.6 %，银 3 g/t').value).toBe(
      '铅\u00a02.6\u00a0%，银\u00a03\u00a0g/t'
    );
  });
});

describe('splitByproducts', () => {
  const { splitByproducts } = jest.requireActual('@/lib/leads/showcase');
  it('keeps the main metal large and the by-products as written', () => {
    expect(
      splitByproducts('свинец 2,6 %, цинк 0,09 %, серебро 3 г/т', 'ru')
    ).toEqual({
      main: 'свинец 2,6 %',
      rest: 'цинк 0,09 %, серебро 3 г/т',
    });
    expect(
      splitByproducts('lead 4.05%, zinc 2.55%, gold about 1 g/t', 'en').rest
    ).toBe('zinc 2.55%, gold about 1 g/t');
    expect(
      splitByproducts(
        'қорғасын 4,05 %, мырыш 2,55 %, алтын шамамен 1 г/т',
        'kz'
      ).main
    ).toBe('қорғасын 4,05 %');
  });
  it('cuts at the Chinese list comma', () => {
    expect(splitByproducts('铅 2.6 %，锌 0.09 %，银 3 g/t', 'zh')).toEqual({
      main: '铅 2.6 %',
      rest: '锌 0.09 %，银 3 g/t',
    });
    expect(splitByproducts('铅 4.05 %，锌 2.55 %，金约 1 g/t', 'zh').rest).toBe(
      '锌 2.55 %，金约 1 g/t'
    );
  });
  // ПОРЯДОЧЕК 12.12: qualifiers with a figure stay with the main number.
  it.each([
    ['ru', 'золото 5,0 г/т, одна проба'],
    ['ru', 'медь 0,45 %'],
    ['ru', 'углерод 32,53 %, зола 63,67 %'],
    ['kz', 'мыс 4,73 %, орташа қалыңдығы 2,53 м'],
    ['kz', 'вольфрам үш сынамада 0,01–0,02 %, біреуінде 0,005 %'],
    ['zh', '铜 4.73 %，平均厚度 2.53 m'],
    ['zh', '钼 0.105 %，21 m'],
    ['zh', '三件样品钨 0.01–0.02 %，一件 0.005 %'],
    ['zh', '钼 0.2 % 区段 2–5 m，0.1 % 区段至多 17 m'],
    [
      'en',
      'Copper up to 1% — spectral analysis, a group of 2 points (not an average)',
    ],
  ])('%s «%s» is not cut', (locale, value) => {
    expect(splitByproducts(value, locale)).toEqual({ main: value, rest: '' });
  });
});
