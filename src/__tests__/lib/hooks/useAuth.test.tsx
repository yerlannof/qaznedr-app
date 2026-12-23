import { renderHook, act } from '@testing-library/react';
import { hiddenRouteRedirect } from '@/lib/seo/pages';

const push = jest.fn();
jest.mock('next/navigation', () => ({
  useRouter: () => ({ push }),
  usePathname: () => '/zh/auth/login',
}));
jest.mock('next-auth/react', () => ({
  useSession: () => ({
    data: null,
    status: 'unauthenticated',
    update: jest.fn(),
  }),
  signIn: jest.fn().mockResolvedValue({ error: undefined }),
  signOut: jest.fn(),
}));

import { useAuth } from '@/lib/hooks/useAuth';

describe('useAuth.login', () => {
  beforeEach(() => push.mockClear());

  // /auth/done picks the page on the server; /dashboard is a hidden route.
  it('hands over to /auth/done in the current locale', async () => {
    const { result } = renderHook(() => useAuth());
    await act(async () => {
      await result.current.login('owner@qaznedr.kz', 'secret');
    });
    expect(push).toHaveBeenCalledWith('/zh/auth/done');
    expect(hiddenRouteRedirect(push.mock.calls[0][0])).toBeNull();
  });

  it.each([
    ['/zh/gold', '/zh/auth/done?next=%2Fzh%2Fgold'],
    ['https://evil.example/zh/gold', '/zh/auth/done'],
    ['//evil.example', '/zh/auth/done'],
  ])('comes from %s, goes to %s', async (from, to) => {
    const { result } = renderHook(() => useAuth());
    await act(async () => {
      await result.current.login('owner@qaznedr.kz', 'secret', from);
    });
    expect(push).toHaveBeenCalledWith(to);
  });
});
