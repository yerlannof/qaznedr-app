import {
  METAL_PRICES,
  formatChange,
  formatMonth,
  seriesFor,
  sparkPath,
  yearChange,
} from '@/lib/metal-prices';
import { MINERAL_HUBS } from '@/lib/leads/minerals';

describe('С6 metal prices data', () => {
  it('names the World Bank source and its licence', () => {
    expect(METAL_PRICES.source).toMatch(/World Bank/);
    expect(METAL_PRICES.licence).toBe('CC BY 4.0');
    expect(METAL_PRICES.licence_url).toMatch(
      /^https:\/\/www\.worldbank\.org\//
    );
  });

  it('every series has 13 monthly points ending in the same last month', () => {
    for (const s of Object.values(METAL_PRICES.series)) {
      expect(s.points).toHaveLength(13);
      expect(s.points.at(-1)?.month).toBe(METAL_PRICES.last_month);
      expect(s.points.every((p) => p.value > 0)).toBe(true);
    }
  });

  it('molybdenum and tungsten hubs have no open price series', () => {
    const bySlug = Object.fromEntries(
      MINERAL_HUBS.map((h) => [h.slug, seriesFor(h.symbols).length])
    );
    expect(bySlug).toMatchObject({
      gold: 1,
      copper: 1,
      'lead-zinc': 2,
      iron: 1,
      molybdenum: 0,
      tungsten: 0,
    });
  });

  it('computes the 12-month change and formats the month', () => {
    expect(
      yearChange([
        { month: '2025-11', value: 100 },
        { month: '2026-11', value: 90 },
      ])
    ).toBeCloseTo(-10);
    expect(formatMonth('2026-11', 'ru')).toMatch(/ноябр/);
    expect(formatMonth('2026-11', 'en')).toBe('November 2026');
    expect(formatChange(-8.1, 'en')).toBe('-8.1%');
    expect(formatChange(17.6, 'ru')).toMatch(/^\+17,6\s%$/);
  });

  it('draws a sparkline inside its box', () => {
    const d = sparkPath(
      [
        { month: 'a', value: 1 },
        { month: 'b', value: 3 },
        { month: 'c', value: 2 },
      ],
      100,
      20
    );
    expect(d).toBe('M0.0 20.0 L50.0 0.0 L100.0 10.0');
  });
});
