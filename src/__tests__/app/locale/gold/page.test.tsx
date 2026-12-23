import { render, screen } from '@testing-library/react';
import { getServerSession } from 'next-auth';
import { listGoldCards } from '@/lib/gold/cards';
import GoldPage from '@/app/[locale]/gold/page';

jest.mock('next/navigation', () => ({ redirect: jest.fn() }));
jest.mock('next-auth', () => ({ getServerSession: jest.fn() }));
jest.mock('@/lib/services/auth.config', () => ({ authOptions: {} }));
jest.mock('@/components/layouts/Navigation', () => () => null);
jest.mock('@/components/layouts/Footer', () => () => null);
jest.mock('@/lib/gold/cards', () => ({
  listGoldCards: jest.fn(),
  rightsFresh: () => true,
}));
jest.mock('@/components/features/GoldShowcase', () => {
  function GoldShowcase(props: { rows: unknown[]; rightsCaption: string }) {
    return (
      <div data-testid="showcase">
        {props.rows.length} {props.rightsCaption}
      </div>
    );
  }
  return GoldShowcase;
});

const show = async (locale: string) =>
  render(await GoldPage({ params: Promise.resolve({ locale }) }));

beforeEach(() => {
  (getServerSession as jest.Mock).mockResolvedValue({ user: { id: 'u' } });
});

describe('gold page', () => {
  it.each([
    ['ru', 'Сейчас свободных объектов нет.'],
    ['kz', 'Сейчас свободных объектов нет.'],
    ['en', 'No available objects at the moment.'],
    ['zh', 'No available objects at the moment.'],
  ])('%s: no cards, one plain line', async (locale, text) => {
    (listGoldCards as jest.Mock).mockResolvedValue([]);
    const { container } = await show(locale);
    expect(screen.getByText(text)).toBeInTheDocument();
    expect(screen.queryByTestId('showcase')).toBeNull();
    expect(container.textContent).not.toMatch(/не перепроверялись|not recheck/);
  });

  it('with a card the showcase stays', async () => {
    (listGoldCards as jest.Mock).mockResolvedValue([
      { code: 'AU-0001', level: 5, rights_date: '2026-12-23', square: null },
    ]);
    await show('ru');
    expect(screen.getByTestId('showcase')).toHaveTextContent('1 права по');
    expect(screen.queryByText('Сейчас свободных объектов нет.')).toBeNull();
  });
});
