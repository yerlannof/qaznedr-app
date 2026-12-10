/**
 * @jest-environment node
 */
import { renderToStaticMarkup } from 'react-dom/server';

jest.mock('next/navigation', () => ({
  redirect: jest.fn(),
  notFound: jest.fn(),
  useRouter: () => ({ push: jest.fn(), refresh: jest.fn() }),
}));
jest.mock('next/headers', () => ({
  headers: async () => new Map([['user-agent', 'jest']]),
}));
jest.mock('next-auth', () => ({
  getServerSession: async () => ({
    user: { id: 'u1', email: 'buyer@example.com' },
  }),
}));
jest.mock('next-auth/react', () => ({
  useSession: () => ({ data: { user: { email: 'buyer@example.com' } } }),
}));
jest.mock('@/lib/services/auth.config', () => ({ authOptions: {} }));
jest.mock('@/components/layouts/Navigation', () => () => null);
jest.mock('@/components/layouts/Footer', () => () => null);
jest.mock('@/lib/leads/public-queries', () => ({
  getPublishedLeadByCode: async () => ({
    code: 'QN-0000',
    teaser_title: 'Золото — образец',
  }),
}));
jest.mock('@/lib/leads/showcase', () => ({ isShowcaseRow: () => false }));
const mockPrivate = { current: null as unknown };
jest.mock('@/lib/leads/private-access', () => ({
  readPrivateForEntitled: async () => mockPrivate.current,
}));

describe('/leads/[code]/full — no access yet (audit P2, two palettes)', () => {
  it('uses the site brand tokens only: no old gray, green or #0A84FF', async () => {
    const { default: Page } = await import(
      '@/app/[locale]/leads/[code]/full/page'
    );
    const html = renderToStaticMarkup(
      await Page({ params: Promise.resolve({ locale: 'ru', code: 'QN-0000' }) })
    );
    expect(html).toContain('Доступ ещё не открыт');
    expect(html).toContain('Запросить доступ');
    expect(html).not.toMatch(
      /\b(text|bg|border)-(gray|green|red)-\d|#0A84FF|#0A0A0A|gold-(dark|light)/
    );
    expect(html).toContain('bg-brand-bg');
    expect(html).toContain('brand-button');
  });
});

describe('/leads/[code]/full — open package (audit P2, two palettes, part 3b)', () => {
  it('uses the site brand tokens only, labels at 13 px or more', async () => {
    mockPrivate.current = {
      watermarkToken: 'WM-0000',
      private: {
        name: 'Участок «Образец»',
        raion: 'Район-заглушка',
        lat: 50,
        lon: 70,
      },
    };
    const { default: Page } = await import(
      '@/app/[locale]/leads/[code]/full/page'
    );
    const html = renderToStaticMarkup(
      await Page({ params: Promise.resolve({ locale: 'ru', code: 'QN-0000' }) })
    );
    mockPrivate.current = null;
    expect(html).toContain('Полный доступ');
    expect(html).toContain('Участок «Образец»');
    const page = html.replace(
      /<div[^>]*aria-hidden="true"[\s\S]*?<\/div><\/div>/,
      ''
    );
    expect(page).not.toMatch(
      /\b(text|bg|border)-(gray|green|red)-\d|#0A84FF|#0A0A0A|#141414|rgba\(200,162,75|text-xs|text-\[1[0-2]px\]/
    );
    expect(page).toContain('bg-brand-surface');
  });
});
