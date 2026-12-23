import { render, screen } from '@testing-library/react';
import { getServerSession } from 'next-auth';
import { listGoldCards } from '@/lib/gold/cards';
import { goldUi } from '@/lib/gold/ui';
import GoldPage from '@/app/[locale]/gold/page';

jest.mock('next/navigation', () => ({ redirect: jest.fn() }));
jest.mock('next-auth', () => ({ getServerSession: jest.fn() }));
jest.mock('@/components/features/GoldEmpty', () => {
  function GoldEmpty({ locale }: { locale: string }) {
    return <div data-testid="empty">{locale}</div>;
  }
  return GoldEmpty;
});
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
  it.each(['ru', 'kz', 'en', 'zh'])(
    '%s: no cards, no intro and no rights line',
    async (locale) => {
      (listGoldCards as jest.Mock).mockResolvedValue([]);
      const { container } = await show(locale);
      expect(screen.getByTestId('empty')).toHaveTextContent(locale);
      expect(screen.queryByTestId('showcase')).toBeNull();
      expect(container.textContent).not.toContain(goldUi(locale).lead);
      expect(container.textContent).not.toContain('e-qazyna');
    }
  );

  it('with a card the intro and the showcase stay', async () => {
    (listGoldCards as jest.Mock).mockResolvedValue([
      { code: 'AU-0001', level: 5, rights_date: '2026-12-23', square: null },
    ]);
    await show('ru');
    expect(screen.getByTestId('showcase')).toHaveTextContent('1 права по');
    expect(screen.getByText(goldUi('ru').lead)).toBeInTheDocument();
    expect(screen.queryByTestId('empty')).toBeNull();
  });
});
