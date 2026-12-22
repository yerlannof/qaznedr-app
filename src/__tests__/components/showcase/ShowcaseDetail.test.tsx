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

// 22.12: «спектрозолотометрическая» pushed the phone page 127 px sideways.
it('lets a long word in the headline figure break', () => {
  const { container } = renderDetail();
  expect(container.querySelector('p.text-4xl')).toHaveClass(
    'hyphens-auto',
    '[overflow-wrap:anywhere]'
  );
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

describe('С2 object page', () => {
  const labelled = {
    ...fakeShowcase,
    facts: {
      ru: [
        'Тип объекта: кварцевая жила',
        'Автор отчёта оценил объект отрицательно — по кондициям и экономике своего времени',
      ],
    },
  };

  it('shows the facts as a «what is known» table in the package order, with the two caveats', () => {
    const { container } = render(
      <ShowcaseDetail showcase={labelled} locale="ru" contacts={contacts} />
    );
    expect(
      screen.getByRole('heading', { level: 2, name: 'Что известно' })
    ).toBeInTheDocument();
    const rows = container.querySelectorAll('[data-fact-row]');
    expect(rows).toHaveLength(2);
    expect(rows[0].querySelector('th')).toHaveTextContent('Тип объекта');
    expect(rows[0].querySelector('td')).toHaveTextContent('кварцевая жила');
    expect(rows[1].querySelector('th')).toBeNull();
    expect(rows[1]).toHaveTextContent(labelled.facts.ru[1]);
    expect(
      screen.getByText(/не суммируются\. Это не выписка из реестра/)
    ).toBeInTheDocument();
  });

  it('breadcrumbs lead home, to the catalogue and to the catalogue of the oblast', () => {
    const { container } = renderDetail();
    expect(screen.getByRole('link', { name: 'Главная' })).toHaveAttribute(
      'href',
      '/ru'
    );
    expect(
      screen.getByRole('link', { name: 'Карагандинская область' })
    ).toHaveAttribute('href', '/ru/leads?region=karagandy');
    expect(
      container.querySelector('nav [aria-current="page"]')
    ).toHaveTextContent('QN-99');
  });

  it('states the circle radius, never a point', () => {
    const { container } = renderDetail();
    expect(screen.getByText(/Радиус круга — 50 км\./)).toBeInTheDocument();
    expect(container.querySelectorAll('[data-zone]')).toHaveLength(1);
    expect(container.textContent).not.toMatch(/48[.,]5|70[.,]0/);
  });

  it('lists other finds of the oblast and links the rest of the catalogue', () => {
    const other = { ...fakeShowcase, card_id: 'QN-100' };
    const { container, rerender } = render(
      <ShowcaseDetail
        showcase={fakeShowcase}
        locale="ru"
        contacts={contacts}
        others={[other]}
      />
    );
    const block = container.querySelector('[data-region-others]')!;
    expect(block).not.toBeNull();
    expect(screen.getByRole('link', { name: 'QN-100' })).toHaveAttribute(
      'href',
      '/ru/leads/QN-100'
    );
    expect(
      screen.getByRole('link', { name: 'Все объекты области в каталоге' })
    ).toHaveAttribute('href', '/ru/leads?region=karagandy');
    rerender(
      <ShowcaseDetail showcase={fakeShowcase} locale="ru" contacts={contacts} />
    );
    expect(container.querySelector('[data-region-others]')).toBeNull();
  });
});

it('joins the Chinese contact note and reply time without a space after «。» (п.7б)', () => {
  const { container } = renderDetail('zh');
  const note = container.querySelector('[data-reply-time]')!.parentElement!;
  expect(note.textContent).toContain('。我们将在');
  const ru =
    renderDetail('ru').container.querySelector(
      '[data-reply-time]'
    )!.parentElement!;
  expect(ru.textContent).toMatch(/\. Ответим|\S \S/);
});

describe('hero figure: main metal large, by-products small (ЗАДАЧИ 12.12)', () => {
  const withHeadline = (ru: string, zh?: string) => ({
    ...fakeShowcase,
    headline: { ...fakeShowcase.headline, ru, ...(zh ? { zh } : {}) },
  });
  // glueUnits keeps a number with its unit by a no-break space.
  const plain = (el: Element | null) =>
    el!.textContent!.replace(/\u00a0/g, ' ');
  const renderWith = (card: typeof fakeShowcase, locale: 'ru' | 'zh') =>
    render(
      <ShowcaseDetail showcase={card} locale={locale} contacts={contacts} />
    );

  it('puts only the main metal in the large line', () => {
    const { container } = renderWith(
      withHeadline('Среднее по зоне: свинец 2,6 %, цинк 0,09 %, серебро 3 г/т'),
      'ru'
    );
    const small = container.querySelector('[data-byproducts]')!;
    expect(plain(small)).toBe('цинк 0,09 %, серебро 3 г/т');
    expect(plain(small.previousElementSibling)).toBe('свинец 2,6 %');
  });

  it('splits by the language of the text: Russian fallback on a Chinese page', () => {
    const { container } = renderWith(
      withHeadline('Среднее: свинец 2,6 %, цинк 0,09 %'),
      'zh'
    );
    expect(plain(container.querySelector('[data-byproducts]'))).toBe(
      'цинк 0,09 %'
    );
  });

  it('keeps a qualifier with the main number (no small line)', () => {
    const { container } = renderWith(fakeShowcase, 'ru');
    expect(container.querySelector('[data-byproducts]')).toBeNull();
  });
});

it('leaves out the fragments heading when the card has no scan', () => {
  render(
    <ShowcaseDetail
      showcase={{ ...fakeShowcase, images: [] }}
      locale="ru"
      contacts={contacts}
    />
  );
  expect(
    screen.queryByText(translate('ru', 'showcase.scansHeading'))
  ).not.toBeInTheDocument();
  expect(screen.getByText(fakeShowcase.source!.ru)).toBeInTheDocument();
});
