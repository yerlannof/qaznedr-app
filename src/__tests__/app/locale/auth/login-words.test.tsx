import { fireEvent, render, screen } from '@testing-library/react';
import LoginPage from '@/app/[locale]/auth/login/page';

let mockLocale = 'ru';
jest.mock('@/lib/hooks/useAuth', () => ({
  useAuth: () => ({
    login: async () => ({ success: false, error: 'CredentialsSignin' }),
  }),
}));
jest.mock('next-auth/react', () => ({ signIn: jest.fn() }));
jest.mock('@/hooks/useTranslation', () => ({
  useTranslation: () => ({ locale: mockLocale, t: (k: string) => k }),
}));

it.each([
  [
    'ru',
    'Войти',
    'Электронная почта',
    'Не удалось войти. Проверьте почту и пароль.',
  ],
  [
    'kz',
    'Войти',
    'Электронная почта',
    'Не удалось войти. Проверьте почту и пароль.',
  ],
  [
    'en',
    'Sign in',
    'Email',
    'Could not sign in. Check your email and password.',
  ],
  ['zh', '登录', '电子邮箱', '登录失败，请检查邮箱和密码。'],
])(
  '%s: words and the error of the sign-in screen',
  async (l, title, email, failed) => {
    mockLocale = l;
    const { container } = render(<LoginPage />);
    expect(screen.getByRole('heading')).toHaveTextContent(title);
    expect(screen.getByLabelText(email)).toBeInTheDocument();
    if (l === 'en' || l === 'zh')
      expect(container.textContent).not.toMatch(/[а-яё]/i);
    fireEvent.submit(container.querySelector('form')!);
    expect(await screen.findByText(failed)).toBeInTheDocument();
    expect(container.textContent).not.toContain('CredentialsSignin');
  }
);
