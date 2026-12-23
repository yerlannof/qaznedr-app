import { redirect } from 'next/navigation';
import { getCurrentAdmin } from '@/lib/auth/admin';
import SignedInPage from '@/app/[locale]/auth/done/page';

jest.mock('next/navigation', () => ({
  redirect: jest.fn((to: string) => {
    throw new Error(`to ${to}`);
  }),
}));
jest.mock('@/lib/auth/admin', () => ({
  getCurrentAdmin: jest.fn(),
  isAdminRole: (r?: string) => r === 'admin' || r === 'super_admin',
}));

const go = (role: string | null, next?: string | string[]) => {
  (getCurrentAdmin as jest.Mock).mockResolvedValue(role && { role });
  return SignedInPage({
    params: Promise.resolve({ locale: 'zh' }),
    searchParams: Promise.resolve({ next }),
  });
};
afterEach(() => (redirect as unknown as jest.Mock).mockClear());

it.each([
  ['user', '/zh/gold', '/zh/gold'],
  ['super_admin', '/zh/gold', '/zh/gold'],
  ['super_admin', undefined, '/zh/admin'],
  ['admin', undefined, '/zh/admin'],
  ['user', undefined, '/zh/leads'],
  ['moderator', undefined, '/zh/leads'],
  [null, undefined, '/zh/leads'],
  ['user', 'https://evil.example/', '/zh/leads'],
  ['user', '/.//evil.example', '/zh/leads'],
  ['user', '/zh/auth/login', '/zh/leads'],
  ['user', '/auth/done?next=/auth/done', '/zh/leads'],
  ['user', ['/zh/gold', '/x'], '/zh/leads'],
])('%s from %j goes to %s', async (role, next, to) => {
  await expect(go(role, next)).rejects.toThrow(`to ${to}`);
});
