import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ShowcaseDisclaimer from '@/components/showcase/ShowcaseDisclaimer';
import { translate } from '@/lib/i18n/translations';

const html = (cards?: Parameters<typeof ShowcaseDisclaimer>[0]['cards']) =>
  renderToStaticMarkup(<ShowcaseDisclaimer locale="ru" cards={cards} />);
const esc = (s: string) => s.replace(/"/g, '&quot;');

describe('ShowcaseDisclaimer rights sentence (10.12: rights after the NDA)', () => {
  it('home (no cards passed) prints the version without rights', () => {
    expect(html()).toContain(
      esc(translate('ru', 'showcase.disclaimerNoRights'))
    );
  });
  it('cards without rights text print the version without rights', () => {
    const out = html([
      { commodity: ['Au'], rights: { checked_at: '2026-11-11' } },
      { commodity: ['coal'], rights: { checked_at: '2026-11-11' } },
    ] as never);
    expect(out).toContain(esc(translate('ru', 'showcase.disclaimerNoRights')));
    expect(out).toContain(esc(translate('ru', 'showcase.disclaimerCoal')));
    expect(out).not.toContain('наша проверка');
  });
  it('a metal card that still prints rights keeps the full version', () => {
    const out = html([
      {
        commodity: ['Au'],
        rights: { status: { ru: 'x' }, checked_at: '2026-11-11' },
      },
    ] as never);
    expect(out).toContain(esc(translate('ru', 'showcase.disclaimer')));
  });
});
