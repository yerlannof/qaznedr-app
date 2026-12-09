import { fireEvent, render, screen, within } from '@testing-library/react';
import { usePathname } from 'next/navigation';
import { useSession, signOut } from 'next-auth/react';
import Navigation from '@/components/layouts/Navigation';
import { GUIDE } from '@/lib/insights/registry';

jest.mock('next/navigation', () => ({ usePathname: jest.fn() }));
jest.mock('next-auth/react', () => ({
  useSession: jest.fn(),
  signOut: jest.fn(),
}));
jest.mock('@/components/ui/ThemeToggle', () => ({
  ThemeToggle: () => <span>Theme</span>,
}));

beforeEach(() => {
  (usePathname as jest.Mock).mockReturnValue('/ru/leads/ABC-123');
  (useSession as jest.Mock).mockReturnValue({ data: null });
});

describe('Navigation', () => {
  it('preserves guide context in article contact and contact language links', () => {
    (usePathname as jest.Mock).mockReturnValue(
      `/ru/insights/${GUIDE.geologicalMap}`
    );
    const { rerender } = render(<Navigation />);
    expect(screen.getByRole('link', { name: 'Связаться' })).toHaveAttribute(
      'href',
      `/ru/contact?guide=${GUIDE.geologicalMap}`
    );
    (usePathname as jest.Mock).mockReturnValue('/ru/contact');
    rerender(<Navigation guideSlug={GUIDE.geologicalMap} />);
    expect(screen.getByRole('link', { name: 'English' })).toHaveAttribute(
      'href',
      `/en/contact?guide=${GUIDE.geologicalMap}`
    );
  });
  it('shows the equipment section by default; =false hides it (С7б)', () => {
    const { unmount } = render(<Navigation />);
    expect(
      screen.getByRole('link', { name: 'Техника и подрядчики' })
    ).toHaveAttribute('href', '/ru/equipment');
    unmount();
    process.env.NEXT_PUBLIC_EQUIPMENT_MENU = 'false';
    try {
      render(<Navigation />);
      expect(
        screen.queryByRole('link', { name: 'Техника и подрядчики' })
      ).not.toBeInTheDocument();
    } finally {
      delete process.env.NEXT_PUBLIC_EQUIPMENT_MENU;
    }
  });
  it('keeps the current path when changing language on desktop and mobile', () => {
    render(<Navigation />);
    expect(screen.getByRole('link', { name: 'English' })).toHaveAttribute(
      'href',
      '/en/leads/ABC-123'
    );

    fireEvent.click(screen.getByRole('button', { name: 'Меню' }));
    const menu = screen.getByRole('dialog');
    expect(
      within(menu).getByRole('button', { name: 'Закрыть' })
    ).toBeInTheDocument();
    expect(within(menu).getByRole('link', { name: '中文' })).toHaveAttribute(
      'href',
      '/zh/leads/ABC-123'
    );
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('keeps admin and logout actions for an authenticated user', () => {
    (useSession as jest.Mock).mockReturnValue({
      data: { user: { name: 'Owner' } },
    });
    render(<Navigation />);
    expect(screen.getByRole('link', { name: 'Админка' })).toHaveAttribute(
      'href',
      '/ru/admin'
    );
    fireEvent.click(screen.getByRole('button', { name: 'Выйти' }));
    expect(signOut).toHaveBeenCalledWith({ callbackUrl: '/ru' });
  });

  it('keeps an approved service topic when changing language on contact', () => {
    (usePathname as jest.Mock).mockReturnValue('/ru/contact');
    render(<Navigation serviceTopic="geology" />);
    expect(screen.getByRole('link', { name: 'English' })).toHaveAttribute(
      'href',
      '/en/contact?service=geology'
    );
    fireEvent.click(screen.getByRole('button', { name: 'Меню' }));
    expect(
      within(screen.getByRole('dialog')).getByRole('link', { name: '中文' })
    ).toHaveAttribute('href', '/zh/contact?service=geology');
  });

  it('keeps known service context on desktop and mobile contact actions', () => {
    (usePathname as jest.Mock).mockReturnValue('/ru/services/legal');
    render(<Navigation serviceTopic="licensing" />);
    expect(screen.getByRole('link', { name: 'Связаться' })).toHaveAttribute(
      'href',
      '/ru/contact?service=licensing'
    );
    expect(screen.getByRole('link', { name: 'English' })).toHaveAttribute(
      'href',
      '/en/services/legal'
    );
    fireEvent.click(screen.getByRole('button', { name: 'Меню' }));
    expect(
      within(screen.getByRole('dialog')).getByRole('link', {
        name: 'Связаться',
      })
    ).toHaveAttribute('href', '/ru/contact?service=licensing');
  });

  it('keeps a validated guide across service language and contact links', () => {
    (usePathname as jest.Mock).mockReturnValue('/ru/services/legal');
    render(
      <Navigation serviceTopic="licensing" guideSlug={GUIDE.geologicalMap} />
    );
    expect(screen.getByRole('link', { name: 'Связаться' })).toHaveAttribute(
      'href',
      `/ru/contact?service=licensing&guide=${GUIDE.geologicalMap}`
    );
    expect(screen.getByRole('link', { name: 'English' })).toHaveAttribute(
      'href',
      `/en/services/legal?guide=${GUIDE.geologicalMap}`
    );
  });
});

it('keeps the service navigation active when its href carries a guide', () => {
  (usePathname as jest.Mock).mockReturnValue('/ru/services/legal');
  render(
    <Navigation serviceTopic="licensing" guideSlug={GUIDE.geologicalMap} />
  );
  expect(screen.getByRole('link', { name: 'Услуги' })).toHaveAttribute(
    'aria-current',
    'page'
  );
});
it('carries the current article into the services navigation link', () => {
  (usePathname as jest.Mock).mockReturnValue(
    `/ru/insights/${GUIDE.geologicalMap}`
  );
  render(<Navigation />);
  expect(screen.getByRole('link', { name: 'Услуги' })).toHaveAttribute(
    'href',
    `/ru/services?guide=${GUIDE.geologicalMap}`
  );
});

it('shows the header contact button from 768 px, next to the burger below 1280 px', () => {
  render(<Navigation />);
  const contact = screen.getByRole('link', { name: 'Связаться' });
  const burger = screen.getByRole('button', { name: 'Меню' });
  // Hidden on phones (the floating MobileTabBar button covers < 768 px)...
  expect(contact).toHaveClass(
    'brand-button',
    'brand-focus',
    'hidden',
    'md:inline-flex',
    'min-h-11',
    'items-center',
    'whitespace-nowrap',
    'px-4',
    'text-sm'
  );
  expect(contact).not.toHaveClass('inline-flex');
  // ...and no xl-only ancestor hides it between 768 and 1279 px.
  let node: HTMLElement | null = contact.parentElement;
  while (node && node.tagName !== 'NAV') {
    expect(node.className).not.toMatch(/(^|\s)hidden(\s|$)/);
    node = node.parentElement;
  }
  // Same row as the burger trigger, button first.
  const row = contact.parentElement!;
  expect(row).toContainElement(burger);
  expect(
    contact.compareDocumentPosition(burger) & Node.DOCUMENT_POSITION_FOLLOWING
  ).toBeTruthy();
});
