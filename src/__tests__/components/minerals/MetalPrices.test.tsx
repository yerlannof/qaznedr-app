import { render } from '@testing-library/react';
import MetalPrices from '@/components/minerals/MetalPrices';
import { METAL_PRICES } from '@/lib/metal-prices';

describe('MetalPrices', () => {
  it('shows each hub series with unit, change, source and licence', () => {
    const { container } = render(
      <MetalPrices symbols={['Pb', 'Zn']} locale="ru" />
    );
    const rows = container.querySelectorAll('[data-price]');
    expect([...rows].map((r) => r.getAttribute('data-price'))).toEqual([
      'Pb',
      'Zn',
    ]);
    const text = container.textContent ?? '';
    expect(text).toContain('Свинец, LME');
    expect(text).toContain('$ за тонну');
    expect(text).toMatch(/за 12 месяцев: [+−-]?\d/);
    expect(text).toContain('не оценка участков');
    const licence = container.querySelector('a[rel~="license"]');
    expect(licence?.textContent).toBe('CC BY 4.0');
    if (METAL_PRICES.review_url) {
      expect(
        container.querySelector('[data-market-review]')?.getAttribute('href')
      ).toBe(METAL_PRICES.review_url);
    }
  });

  it('renders nothing for a metal without an open series', () => {
    const { container } = render(<MetalPrices symbols={['W']} locale="en" />);
    expect(container.innerHTML).toBe('');
  });

  it('labels the units in every language', () => {
    for (const locale of ['en', 'kz', 'zh'] as const) {
      const { container } = render(
        <MetalPrices symbols={['Au', 'Fe']} locale={locale} />
      );
      expect(container.textContent).not.toMatch(/metalPrices\./);
    }
  });
});
