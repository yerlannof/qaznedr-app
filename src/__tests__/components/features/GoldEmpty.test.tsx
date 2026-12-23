import { render, screen } from '@testing-library/react';
import { listPublishedLeads } from '@/lib/leads/public-queries';
import GoldEmpty from '@/components/features/GoldEmpty';

jest.mock('@/lib/leads/public-queries', () => ({
  listPublishedLeads: jest.fn(),
}));

const totals = (t: Record<string, number>) =>
  (listPublishedLeads as jest.Mock).mockImplementation(
    async ({ mineral }: { mineral: string }) => ({ total: t[mineral] ?? 0 })
  );
const show = async (locale: string) => render(await GoldEmpty({ locale }));
const links = () =>
  screen
    .getAllByRole('link')
    .map((a) => `${a.getAttribute('href')} ${a.textContent}`);

it.each([
  [
    'ru',
    'В этом разделе сейчас нет объектов.',
    'Смотреть участки с золотом',
    'Медь',
  ],
  [
    'kz',
    'В этом разделе сейчас нет объектов.',
    'Смотреть участки с золотом',
    'Медь',
  ],
  [
    'en',
    'There are no objects in this section at the moment.',
    'View gold areas',
    'Copper',
  ],
  ['zh', '本栏目目前没有项目。', '查看金矿区', '铜'],
])(
  '%s: the line and the way to the catalogue',
  async (l, line, gold, copper) => {
    totals({ gold: 19, copper: 17 });
    await show(l);
    expect(screen.getByText(line)).toBeInTheDocument();
    expect(links()).toEqual([
      `/${l}/minerals/gold ${gold} (19)`,
      `/${l}/minerals/copper ${copper} (17)`,
    ]);
  }
);

it('offers no metal without areas', async () => {
  totals({ iron: 4 });
  await show('ru');
  expect(links()).toEqual(['/ru/minerals/iron Железо (4)']);
});
