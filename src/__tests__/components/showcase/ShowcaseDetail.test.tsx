jest.mock('@vercel/analytics', () => ({ track: jest.fn() }));
jest.mock('@/components/features/ContactChannels', () => ({
  __esModule: true,
  default: ({ leadCode }: { leadCode?: string }) => (
    <div data-testid="channels">{leadCode}</div>
  ),
}));
import { render, screen } from '@testing-library/react';
import ShowcaseDetail from '@/components/showcase/ShowcaseDetail';
import { translate } from '@/lib/i18n/translations';
import { contacts, fakeShowcase } from '../../mocks/showcase-fixture';

function renderDetail(locale: 'ru' | 'zh' = 'ru') {
  return render(
    <ShowcaseDetail
      showcase={fakeShowcase}
      locale={locale}
      contacts={contacts}
    />
  );
}

it('has one h1 built from metals and oblast only', () => {
  renderDetail();
  const h1 = screen.getAllByRole('heading', { level: 1 });
  expect(h1).toHaveLength(1);
  expect(h1[0]).toHaveTextContent('Золото, медь — Карагандинская область');
});

it('shows every scan, the source line and the verbatim disclaimer', () => {
  renderDetail();
  expect(
    screen.getAllByAltText('Фрагмент архивного отчёта, названия скрыты')
  ).toHaveLength(2);
  expect(screen.getByText(fakeShowcase.source!.ru)).toBeInTheDocument();
  expect(
    screen.getByText(translate('ru', 'showcase.disclaimer'))
  ).toBeInTheDocument();
});

it('gives a coal card the coal disclaimer instead of the metals one', () => {
  render(
    <ShowcaseDetail
      showcase={{ ...fakeShowcase, commodity: ['coal'], commodity_ru: 'Уголь' }}
      locale="ru"
      contacts={contacts}
    />
  );
  expect(
    screen.getByText(translate('ru', 'showcase.disclaimerCoal'))
  ).toBeInTheDocument();
  expect(
    screen.queryByText(translate('ru', 'showcase.disclaimer'))
  ).not.toBeInTheDocument();
});

it('keeps the caveats next to the number', () => {
  renderDetail();
  for (const fact of fakeShowcase.facts.ru) {
    expect(screen.getByText(fact)).toBeInTheDocument();
  }
});

it('uses the site contact block (one WhatsApp, WeChat on zh) keyed by card number', () => {
  const { container } = renderDetail();
  expect(screen.getByTestId('channels')).toHaveTextContent('QN-99');
  expect(container.querySelector('#contact')).not.toBeNull();
  expect(container.querySelectorAll('a[href^="https://wa.me/"]')).toHaveLength(
    0
  );
});

it('draws the region scheme with the single circle and the boundary credit', () => {
  const { container } = renderDetail();
  expect(container.querySelectorAll('[data-zone]')).toHaveLength(1);
  expect(
    screen.getByText(translate('ru', 'showcase.mapCredit'))
  ).toBeInTheDocument();
});

it('shows satellite lines only when the package has them', () => {
  const { rerender } = renderDetail();
  expect(screen.queryByText(/Снимок ASTER/)).not.toBeInTheDocument();
  rerender(
    <ShowcaseDetail
      showcase={{
        ...fakeShowcase,
        satellite: { ru: ['Снимок ASTER: у точки признаки изменения'] },
      }}
      locale="ru"
      contacts={contacts}
    />
  );
  expect(
    screen.getByText('Снимок ASTER: у точки признаки изменения')
  ).toBeInTheDocument();
});

it('hides the rights block, its date and the rights disclaimer sentence when the card has no rights text', () => {
  const noRights = {
    ...fakeShowcase,
    rights: { checked_at: fakeShowcase.rights.checked_at },
  };
  for (const locale of ['ru', 'en'] as const) {
    const { unmount } = render(
      <ShowcaseDetail showcase={noRights} locale={locale} contacts={contacts} />
    );
    expect(
      screen.queryByRole('heading', {
        name: translate(locale, 'showcase.rightsHeading'),
      })
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/28\.09\.2026/)).not.toBeInTheDocument();
    expect(
      screen.getByText(translate(locale, 'showcase.disclaimerNoRights'))
    ).toBeInTheDocument();
    unmount();
  }
});

it('keeps the rights block when the card has rights text', () => {
  renderDetail();
  expect(
    screen.getByRole('heading', {
      name: translate('ru', 'showcase.rightsHeading'),
    })
  ).toBeInTheDocument();
  expect(screen.getByText(fakeShowcase.rights.status!.ru)).toBeInTheDocument();
});

it('С3: the contact block also carries the one inquiry form with the card code', () => {
  const { container } = renderDetail();
  const form = container.querySelector('#contact [data-inquiry-form]');
  expect(form).not.toBeNull();
  expect(screen.getByText('Запросить сведения')).toBeInTheDocument();
  expect(screen.getByText('Запросить NDA')).toBeInTheDocument();
  expect(screen.getByLabelText('Недропользователь')).toBeInTheDocument();
  expect(screen.getByLabelText(/^Согласен\(на\) на обработку/)).toBeRequired();
});
