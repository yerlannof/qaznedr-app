import { render } from '@testing-library/react';

jest.mock('@/lib/hooks/useAuth', () => ({
  useAuth: () => ({ login: jest.fn() }),
}));
jest.mock('next-auth/react', () => ({ signIn: jest.fn() }));
jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn() }),
}));
jest.mock('@/hooks/useTranslation', () => ({
  useTranslation: () => ({ locale: 'ru', t: (k: string) => k }),
}));

import LoginPage from '@/app/[locale]/auth/login/page';
import ProfileTypeSelector from '@/components/features/ProfileTypeSelector';

// The sign-in and profile-type screens sit on the site brand tokens, not the
// old gray / iOS-blue palette (two-palettes paper 11.12, part 1).
const OLD =
  /\b(?:bg|text|border|ring|placeholder)-(?:gray|red)-\d{2,3}\b|#0A84FF|#0A0A0A|#141414/;

it('draws the sign-in screen in brand tokens', () => {
  const { container } = render(<LoginPage />);
  const html = container.innerHTML;
  expect(html).not.toMatch(OLD);
  expect(html).toContain('bg-brand-bg');
  expect(container.querySelector('button[type="submit"]')).toHaveClass(
    'brand-button'
  );
});

it('draws the profile-type cards in brand tokens', () => {
  const { container } = render(<ProfileTypeSelector />);
  const html = container.innerHTML;
  expect(html).not.toMatch(OLD);
  expect(html).toContain('border-brand-line');
});
