// node --test scripts/showcase-stop-phrases.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { stopPhraseHits } from './showcase-stop-phrases.mjs';

const card = (facts, extra = {}) => ({
  card_id: 'QN-01',
  headline: { ru: 'Золото 3,47 г/т' },
  facts: { ru: facts },
  ...extra,
});

test('live phrases of 10.12 are refused in every language', () => {
  for (const s of [
    'Автор отчёта оценил объект отрицательно — по кондициям и экономике своего времени',
    'Есеп авторы объектіні теріс бағалаған',
    "The report's author assessed the object negatively",
    '报告作者对该对象给出否定评价',
    'Стадия: разведан, запасы утверждены; в государственном учёте на 01.01.2011',
    'Запасы А+В+С1 (советский подсчёт, в Государственном балансе на 01.01.2011)',
    'Кроме А+В+С1 в учёте примерно столько же запасов категории С2',
    'Зольность 10–30 % (по Государственному балансу)',
    'on the state register as of 01.01.2011',
    '截至2011年1月1日列入国家统计',
    '93,9 тыс. т (руда или графит — в источнике не уточнено; утверждение не найдено)',
    'объект малоперспективный',
    'самостоятельного значения не имеет',
    'Запасы: по сводке запасов бассейна запасы отнесены к забалансовым',
    'бассейн қорлары жиынтығы бойынша қорлар баланстан тыс деп жатқызылған',
    'the reserves were classed as off-balance',
    '储量列为表外储量',
    'низшая теплота рабочего топлива в наших материалах не дана',
    'Кейінгі жұмыстар біздің материалдарда жоқ',
    'There is no later work in our materials',
    'our materials contain no reserve figures',
    '我们的资料中没有更晚的工作',
  ])
    assert.ok(stopPhraseHits(card([s])).length > 0, s);
});

test('facts that sell pass, including look-alikes', () => {
  for (const s of [
    'Запасы категорий А+В+С1 (советский подсчёт, утверждены ГКЗ СССР): более 1 млрд т',
    'Зола легкоплавкая: котёл подбирать с учётом шлакования',
    'Зольность от 30 до 50 %; в подсчёт балансовых включались угли с зольностью до 45 %',
    'Прогнозные запасы геологов (рукописная оценка авторов отчёта): порядка 1 млн т',
    'Источник: фондовые геологические отчёты и сводные материалы по запасам (сканы в нашем архиве)',
    'Ash content 30 to 50%; the balance estimate included coals with ash up to 45%',
    'Источник: фондовые геологические отчёты (сканы в нашем архиве)',
    'Карточки подготовлены нашими геологами по фондовым геологическим отчётам и сводным материалам по запасам',
  ])
    assert.deepEqual(stopPhraseHits(card([s])), [], s);
});

test('rights text may still say "our check"; the body may not', () => {
  const rights = {
    status: { ru: 'Действующих лицензий нет (наша проверка по карте)' },
    checked_at: '2026-11-11',
  };
  assert.deepEqual(
    stopPhraseHits(card(['Тип: рудопроявление'], { rights })),
    []
  );
  assert.equal(
    stopPhraseHits(card(['Свободен (наша проверка по карте)'])).length,
    1
  );
});
