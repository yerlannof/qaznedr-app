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
jest.mock('@/lib/leads/private-access', () => ({
  readPrivateForEntitled: async () => null,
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
