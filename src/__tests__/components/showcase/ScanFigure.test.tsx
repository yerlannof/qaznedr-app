import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ScanFigure from '@/components/showcase/ScanFigure';

const html = renderToStaticMarkup(
  <ScanFigure
    url="https://x.test/img/QN-102_1.webp"
    v="abc"
    width={1100}
    height={200}
    caption="Фрагмент архивного отчёта, названия скрыты"
    openLabel="Открыть фрагмент в полном размере"
  />
);

describe('ScanFigure: the full-size link is visible (design audit 10.12 п.4)', () => {
  it('prints the open label as visible link text to the full-size scan', () => {
    const links = [
      ...html.matchAll(/<a [^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g),
    ];
    const visible = links.filter(([, , inner]) =>
      inner.includes('Открыть фрагмент в полном размере')
    );
    expect(visible).toHaveLength(1);
    expect(visible[0][1]).toBe('https://x.test/img/QN-102_1.webp?v=abc');
  });

  it('the image link stays out of the tab order, so keyboard users meet one link', () => {
    const tabbable = [...html.matchAll(/<a [^>]*>/g)].filter(
      ([a]) => !a.includes('tabindex="-1"')
    );
    expect(tabbable).toHaveLength(1);
  });
});
