import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { signIn } from 'next-auth/react';
import LoginPage from '@/app/[locale]/auth/login/page';

const mockLogin = jest.fn().mockResolvedValue({ success: true });
jest.mock('@/lib/hooks/useAuth', () => ({
  useAuth: () => ({ login: mockLogin }),
}));
jest.mock('next-auth/react', () => ({ signIn: jest.fn() }));
jest.mock('@/hooks/useTranslation', () => ({
  useTranslation: () => ({ locale: 'ru', t: (k: string) => k }),
}));

it.each([
  ['?callbackUrl=%2Fru%2Fgold', '/ru/gold', '/ru/auth/done?next=%2Fru%2Fgold'],
  ['', null, '/ru/auth/done'],
  [
    '?callbackUrl=https%3A%2F%2Fevil.example',
    'https://evil.example',
    '/ru/auth/done',
  ],
])(
  '%s: password and Google carry the page back',
  async (search, from, google) => {
    window.history.replaceState(null, '', `/ru/auth/login${search}`);
    const { container } = render(<LoginPage />);
    fireEvent.click(screen.getByText('Продолжить с Google'));
    expect(signIn).toHaveBeenLastCalledWith('google', { callbackUrl: google });
    fireEvent.submit(container.querySelector('form')!);
    await waitFor(() =>
      expect(mockLogin).toHaveBeenLastCalledWith('', '', from)
    );
  }
);
