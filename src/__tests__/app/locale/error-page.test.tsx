jest.mock('@/components/layouts/Navigation', () => () => null);
jest.mock('@/components/layouts/Footer', () => () => null);
let locale = 'ru';
jest.mock('@/hooks/useTranslation', () => ({
  useTranslation: () => ({
    locale,
    t: (key: string) =>
      jest.requireActual('@/lib/i18n/translations').translate(locale, key),
  }),
}));

import { fireEvent, render, screen } from '@testing-library/react';
import ErrorPage from '@/app/[locale]/error';

const env = process.env;
beforeEach(() => {
  process.env = { ...env, NEXT_PUBLIC_WHATSAPP_NUMBER: '+7 700 000 00 00' };
});
afterAll(() => {
  process.env = env;
});

it.each(['ru', 'kz', 'en', 'zh'])(
  '%s: says "temporarily unavailable" with a way to reach us',
  (l) => {
    locale = l;
    const reset = jest.fn();
    const { container } = render(<ErrorPage reset={reset} />);
    expect(container.textContent).not.toMatch(/errors\.|notFound\.|contact\./);
    const hrefs = screen
      .getAllByRole('link')
      .map((a) => a.getAttribute('href'));
    expect(hrefs[0]).toMatch(/^https:\/\/wa\.me\/77000000000\?text=/);
    expect(hrefs[1]).toBe(`/${l}/contact`);
    fireEvent.click(screen.getByRole('button'));
    expect(reset).toHaveBeenCalledTimes(1);
  }
);
