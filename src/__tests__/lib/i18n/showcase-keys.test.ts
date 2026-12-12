import { translate } from '@/lib/i18n/translations';

const KEYS = [
  'showcase.rightsChecked',
  'showcase.withdrawn',
  'showcase.disclaimer',
  'showcase.disclaimerCoal',
  'catalog.groups.coal',
  'catalog.stages.deposit',
  'showcase.disclaimerLabel',
  'showcase.whatsappCta',
  'showcase.wechatCta',
  'showcase.more',
  'showcase.overviewLabel',
  'showcase.overviewCaption',
  'showcase.cardMapLabel',
  'showcase.cardMapCaption',
  'showcase.detailMapCaption',
  'showcase.scansHeading',
  'showcase.openScan',
  'showcase.scanDocLabel',
  'showcase.rightsHeading',
  'showcase.contactHeading',
  'showcase.contactNote',
  'showcase.mapCredit',
  'showcase.seoTitle',
  'showcase.seoDescription',
  'showcase.seoDescriptionNoRights',
  'showcase.disclaimerNoRights',
];

describe.each(['ru', 'kz', 'en', 'zh'])('%s showcase copy', (locale) => {
  it.each(KEYS)('%s is translated', (key) => {
    const value = translate(locale, key);
    expect(value).not.toBe(key);
    expect(value.trim().length).toBeGreaterThan(0);
  });
});

it('keeps the Russian disclaimer verbatim from the geobase contract', () => {
  expect(translate('ru', 'showcase.disclaimer')).toBe(
    'Карточки подготовлены нашими геологами по фондовым геологическим отчётам. Числа приведены так, как они записаны в отчёте, с указанием типа значения (максимум отдельной пробы, среднее, прогнозные ресурсы и т. п.); это не запасы, подсчитанные по современным стандартам. Статус прав — наша проверка по публичной карте недропользования на указанную дату, не выписка и не юридическое заключение. Место объекта показано условно: он находится внутри круга, центр круга с объектом не совпадает. Витрина не является публичной офертой. Материалы по объекту — после встречи.'
  );
});

it('keeps the Russian coal disclaimer (coal package README, no JORC or rights sentence since 10.12)', () => {
  expect(translate('ru', 'showcase.disclaimerCoal')).toBe(
    'Карточки подготовлены нашими геологами по фондовым геологическим отчётам и сводным материалам по запасам. Запасы показаны классом размера в категориях советской классификации, с указанием стандарта. Место объекта показано условно: он находится внутри круга, центр круга с объектом не совпадает. Витрина не является публичной офертой. Материалы по объекту — после встречи.'
  );
});

it('prints the rights date with the "not an extract" caveat', () => {
  expect(
    translate('ru', 'showcase.rightsChecked', { date: '28.09.2026' })
  ).toBe('Проверено 28.09.2026, не выписка.');
});

it('no showcase disclaimer for anonymous cards speaks of rights or JORC (10.12)', () => {
  for (const locale of ['ru', 'kz', 'en', 'zh'] as const) {
    for (const key of [
      'showcase.disclaimerNoRights',
      'showcase.disclaimerCoal',
    ]) {
      const text = translate(locale, key);
      expect(text).not.toMatch(
        /JORC|наша проверка|біздің тексер|our check|核查/
      );
    }
  }
});
