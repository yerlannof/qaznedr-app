import { factRows, splitFact } from '@/lib/leads/showcase-facts';

describe('С2 splitFact', () => {
  it('splits a category line at the first colon and keeps the value verbatim', () => {
    expect(splitFact('Вмещающие породы: граниты: порфировидные')).toEqual({
      label: 'Вмещающие породы',
      value: 'граниты: порфировидные',
    });
    expect(splitFact('来源：基金地质报告')).toEqual({
      label: '来源',
      value: '基金地质报告',
    });
  });

  it('keeps a sentence whole when its colon comes after a sentence or a dash', () => {
    for (const line of [
      'Запасов нет. Прогнозные ресурсы: 2 т',
      'Рядом — пункт минерализации: медь',
      'Автор отчёта оценил объект отрицательно — по кондициям своего времени',
      `${'Длинное вступление '.repeat(6)}: 1 г/т`,
    ]) {
      expect(splitFact(line)).toEqual({ label: null, value: line });
    }
  });

  it('never drops, merges or reorders lines', () => {
    const lines = ['Тип объекта: жила', 'Свинец 0,2 %', 'Источник: отчёт'];
    const rows = factRows(lines);
    expect(rows).toHaveLength(3);
    expect(
      rows.map((r) => (r.label ? `${r.label}: ${r.value}` : r.value))
    ).toEqual(lines);
  });
});
