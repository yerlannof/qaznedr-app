import { act, fireEvent, render, screen } from '@testing-library/react';
import { usePathname, useSearchParams } from 'next/navigation';
import MobileTabBar, { FLOAT_ZONE_PX } from '@/components/layouts/MobileTabBar';
import { GUIDE } from '@/lib/insights/registry';
import { renderToStaticMarkup } from 'react-dom/server';

jest.mock('next/navigation', () => ({
  usePathname: jest.fn(),
  useSearchParams: jest.fn(),
}));

beforeEach(() =>
  (useSearchParams as jest.Mock).mockReturnValue(new URLSearchParams())
);

const setPath = (path: string) =>
  (usePathname as jest.Mock).mockReturnValue(path);

describe('MobileTabBar', () => {
  it('keeps a published article slug in its mobile contact action', () => {
    setPath(`/zh/insights/${GUIDE.geologicalMap}`);
    render(<MobileTabBar />);
    expect(screen.getByRole('link')).toHaveAttribute(
      'href',
      `/zh/contact?guide=${GUIDE.geologicalMap}`
    );
  });
  it('shows one localized contact action without navigation tabs', () => {
    setPath('/zh/leads');
    render(<MobileTabBar />);
    expect(screen.getAllByRole('link')).toHaveLength(1);
    expect(screen.getByRole('link', { name: '联系我们' })).toHaveAttribute(
      'href',
      '/zh/contact'
    );
  });

  it('gives a card one pinned request bar with the reply time (design audit п.3)', () => {
    setPath('/kz/leads/ABC-123');
    const { container } = render(<MobileTabBar />);
    const link = screen.getByRole('link');
    expect(link).toHaveAttribute('href', '/kz/leads/ABC-123#contact');
    expect(link).toHaveTextContent('Материалдарды сұрау');
    const bar = container.querySelector('[data-bar="lead-request"]');
    expect(bar).toHaveClass('fixed', 'inset-x-0', 'bottom-0', 'md:hidden');
    expect(bar).toHaveTextContent('1 жұмыс күні ішінде жауап береміз.');
  });

  it('keeps the request bar readable in the dark theme (brand surface under muted reply time)', () => {
    setPath('/ru/leads/ABC-123');
    const { container } = render(<MobileTabBar />);
    const bar = container.querySelector('[data-bar="lead-request"]');
    expect(bar).toHaveClass('dark:bg-brand-surface');
  });

  it('keeps the card bar in place while the reader scrolls down', () => {
    setPath('/ru/leads/QN-04');
    const { container } = render(<MobileTabBar />);
    Object.defineProperty(window, 'scrollY', {
      value: 900,
      configurable: true,
    });
    act(() => {
      fireEvent.scroll(window);
    });
    const bar = container.querySelector('[data-bar="lead-request"]');
    expect(bar).not.toHaveAttribute('data-hidden');
    expect(bar).toHaveTextContent('Запросить материалы');
    expect(bar).toHaveTextContent('Ответим за 1 рабочий день.');
    Object.defineProperty(window, 'scrollY', { value: 0, configurable: true });
  });

  it('sends an asset page visitor to that asset’s contact block', () => {
    setPath('/en/offers/QN-A01');
    render(<MobileTabBar />);
    expect(screen.getByRole('link')).toHaveAttribute(
      'href',
      '/en/offers/QN-A01#contact'
    );
  });

  it('sends a prospecting plot to its own contact block', () => {
    setPath('/ru/prospecting/QN-P07');
    render(<MobileTabBar />);
    expect(screen.getByRole('link')).toHaveAttribute(
      'href',
      '/ru/prospecting/QN-P07#contact'
    );
  });

  it.each([
    ['/ru/services/legal', '/ru/contact?service=licensing'],
    ['/zh/services/geological', '/zh/contact?service=geology'],
  ])('preserves service context from %s', (path, href) => {
    setPath(path);
    render(<MobileTabBar />);
    expect(screen.getByRole('link')).toHaveAttribute('href', href);
  });

  it('preserves a known guide on the service mobile contact action', () => {
    setPath('/zh/services/geological');
    (useSearchParams as jest.Mock).mockReturnValue(
      new URLSearchParams(`guide=${GUIDE.geologicalMap}`)
    );
    render(<MobileTabBar />);
    expect(screen.getByRole('link')).toHaveAttribute(
      'href',
      `/zh/contact?service=geology&guide=${GUIDE.geologicalMap}`
    );
  });

  it('renders non-service CTA without reading suspended search params', () => {
    setPath('/en/leads');
    (useSearchParams as jest.Mock).mockImplementation(() => {
      throw Promise.resolve();
    });
    expect(renderToStaticMarkup(<MobileTabBar />)).toContain(
      'href="/en/contact"'
    );
  });

  it('renders a queryless service CTA while search params are suspended', () => {
    setPath('/en/services/legal');
    (useSearchParams as jest.Mock).mockImplementation(() => {
      throw Promise.resolve();
    });
    expect(renderToStaticMarkup(<MobileTabBar />)).toContain(
      'href="/en/contact?service=licensing"'
    );
  });

  it.each([
    `guide=${GUIDE.geologicalMap}&guide=${GUIDE.geologicalMap}`,
    'guide=private-notes',
  ])('ignores invalid service guide query %s', (query) => {
    setPath('/en/services/legal');
    (useSearchParams as jest.Mock).mockReturnValue(new URLSearchParams(query));
    render(<MobileTabBar />);
    expect(screen.getByRole('link')).toHaveAttribute(
      'href',
      '/en/contact?service=licensing'
    );
  });

  it.each([
    '/en/contact',
    '/ru/admin',
    '/ru/auth/signin',
    '/en/dashboard',
    '/ru/equipment/new',
    '/zh/equipment/new',
    '/ru/equipment',
    '/kz/equipment/my',
    '/ru/equipment/11111111-1111-4111-8111-111111111111',
  ])('is hidden on %s', (path) => {
    setPath(path);
    const { container } = render(<MobileTabBar />);
    expect(container).toBeEmptyDOMElement();
  });

  describe('slides away while the reader scrolls down', () => {
    const scrollTo = (y: number) =>
      act(() => {
        Object.defineProperty(window, 'scrollY', {
          value: y,
          configurable: true,
        });
        fireEvent.scroll(window);
      });
    const wrapper = () => screen.getByRole('link').parentElement!;

    beforeEach(() => {
      jest
        .spyOn(window, 'requestAnimationFrame')
        .mockImplementation((cb: FrameRequestCallback) => {
          // Runs at once; returns 0 so the next scroll schedules a new frame.
          cb(0);
          return 0;
        });
      Object.defineProperty(document.documentElement, 'scrollHeight', {
        value: 6000,
        configurable: true,
      });
      Object.defineProperty(window, 'innerHeight', {
        value: 844,
        configurable: true,
      });
      setPath('/ru/leads');
      render(<MobileTabBar />);
    });
    afterEach(() => {
      jest.restoreAllMocks();
      scrollTo(0);
    });

    it('stays visible near the top', () => {
      scrollTo(100);
      expect(wrapper()).not.toHaveAttribute('data-hidden');
    });

    it('hides on a downward scroll and keeps focus reachable', () => {
      scrollTo(100);
      scrollTo(900);
      expect(wrapper()).toHaveAttribute('data-hidden', 'true');
      expect(wrapper().className).toContain('translate-y-full');
      expect(wrapper().className).toContain('focus-within:translate-y-0');
    });

    it('returns on an upward scroll', () => {
      scrollTo(100);
      scrollTo(900);
      scrollTo(700);
      expect(wrapper()).not.toHaveAttribute('data-hidden');
    });

    it('ignores jitter of a few pixels', () => {
      scrollTo(100);
      scrollTo(900);
      scrollTo(896);
      expect(wrapper()).toHaveAttribute('data-hidden', 'true');
    });

    it('returns near the end of the page', () => {
      scrollTo(100);
      scrollTo(900);
      scrollTo(6000 - 844 - 100);
      expect(wrapper()).not.toHaveAttribute('data-hidden');
    });
  });
  describe('steps aside while the page shows its own contact buttons', () => {
    let fire: (hit: boolean) => void = () => {};
    let observed: Element[] = [];
    beforeEach(() => {
      observed = [];
      (global.IntersectionObserver as unknown as jest.Mock).mockImplementation(
        (cb: IntersectionObserverCallback) => ({
          observe: (el: Element) => {
            // next/link observes its own anchors for prefetch: keep ours only.
            if (!el.hasAttribute('data-inline-contact')) return;
            observed.push(el);
            fire = (hit) =>
              act(() =>
                cb(
                  observed.map(
                    (target) =>
                      ({
                        target,
                        isIntersecting: hit,
                      }) as IntersectionObserverEntry
                  ),
                  {} as IntersectionObserver
                )
              );
          },
          unobserve: jest.fn(),
          disconnect: jest.fn(),
        })
      );
    });

    const renderWithHero = () => {
      setPath('/ru');
      render(
        <>
          <div data-inline-contact="">
            <a href="/ru/leads">hero</a>
          </div>
          <MobileTabBar />
        </>
      );
      return screen.getAllByRole('link').find((a) => a.textContent !== 'hero')!
        .parentElement!;
    };

    it('hides while the hero buttons are on screen (QN phone overlap 12.12)', () => {
      const wrapper = renderWithHero();
      expect(observed).toHaveLength(1);
      fire(true);
      expect(wrapper).toHaveAttribute('data-hidden', 'true');
    });

    it('comes back once the hero buttons leave the screen', () => {
      const wrapper = renderWithHero();
      fire(true);
      fire(false);
      expect(wrapper).not.toHaveAttribute('data-hidden');
    });

    it('stays as before on a page without such buttons', () => {
      setPath('/ru/leads');
      render(<MobileTabBar />);
      expect(observed).toHaveLength(0);
      expect(screen.getByRole('link').parentElement).not.toHaveAttribute(
        'data-hidden'
      );
    });
  });
  describe('does not lie over catalogue controls at the bottom of the screen', () => {
    let fire: (hit: boolean) => void = () => {};
    let observed: Element[] = [];
    let margins: (string | undefined)[] = [];
    beforeEach(() => {
      observed = [];
      margins = [];
      Object.defineProperty(window, 'innerHeight', {
        value: 844,
        configurable: true,
      });
      (global.IntersectionObserver as unknown as jest.Mock).mockImplementation(
        (
          cb: IntersectionObserverCallback,
          opts?: IntersectionObserverInit
        ) => ({
          observe: (el: Element) => {
            if (!el.hasAttribute('data-float-avoid')) return;
            observed.push(el);
            margins.push(opts?.rootMargin);
            fire = (hit) =>
              act(() =>
                cb(
                  observed.map(
                    (target) =>
                      ({
                        target,
                        isIntersecting: hit,
                      }) as IntersectionObserverEntry
                  ),
                  {} as IntersectionObserver
                )
              );
          },
          unobserve: jest.fn(),
          disconnect: jest.fn(),
        })
      );
      setPath('/ru/leads');
      render(
        <>
          <nav data-float-avoid="">tabs</nav>
          <MobileTabBar />
        </>
      );
    });
    const wrapper = () => screen.getByRole('link').parentElement!;

    it('watches only the strip of the screen the button covers', () => {
      expect(observed).toHaveLength(1);
      expect(margins[0]).toBe(`-${844 - FLOAT_ZONE_PX}px 0px 0px 0px`);
    });

    it('steps aside while a marked control is in that strip (catalogue tabs 12.12)', () => {
      fire(true);
      expect(wrapper()).toHaveAttribute('data-hidden', 'true');
    });

    it('comes back once the control leaves the strip', () => {
      fire(true);
      fire(false);
      expect(wrapper()).not.toHaveAttribute('data-hidden');
    });
  });
});
