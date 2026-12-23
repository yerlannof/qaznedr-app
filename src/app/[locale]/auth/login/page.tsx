'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useAuth } from '@/lib/hooks/useAuth';
import { signIn } from 'next-auth/react';
import { useTranslation } from '@/hooks/useTranslation';
import { AlertCircle } from 'lucide-react';
import BrandLogo from '@/components/brand/BrandLogo';
import { loginUi } from '@/lib/auth/login-ui';
import { signedInPath } from '@/lib/auth/return-path';

/** The page the guest was sent here from. */
const cameFrom = () =>
  new URLSearchParams(window.location.search).get('callbackUrl');

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const { login } = useAuth();
  const { locale } = useTranslation();
  const ui = loginUi(locale);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    const result = await login(email, password, cameFrom());

    if (!result.success) {
      // result.error is an internal code ("CredentialsSignin"), not words for a guest
      setError(ui.failed);
    }

    setIsLoading(false);
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4 py-8 bg-brand-bg text-brand-ink">
      <Link
        href={`/${locale}`}
        className="brand-focus mb-6 inline-flex min-h-11 items-center"
        aria-label="QAZNEDR HOLDING"
      >
        <BrandLogo className="w-40" />
      </Link>
      <div className="w-full max-w-md border border-brand-line p-8 bg-brand-surface">
        <h1 className="font-serif text-3xl font-light tracking-tight text-center text-brand-ink">
          {ui.title}
        </h1>

        <form className="mt-8 flex flex-col gap-4" onSubmit={handleSubmit}>
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="email"
              className="text-xs font-medium uppercase tracking-wider text-brand-muted"
            >
              {ui.email}
            </label>
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              required
              className="w-full min-h-11 px-3 py-2.5 border border-brand-line text-sm text-brand-ink bg-brand-bg placeholder:text-brand-muted focus:outline-none focus:ring-2 focus:ring-brand-ink focus:border-transparent transition-colors"
              placeholder="email@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="password"
              className="text-xs font-medium uppercase tracking-wider text-brand-muted"
            >
              {ui.password}
            </label>
            <input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              className="w-full min-h-11 px-3 py-2.5 border border-brand-line text-sm text-brand-ink bg-brand-bg placeholder:text-brand-muted focus:outline-none focus:ring-2 focus:ring-brand-ink focus:border-transparent transition-colors"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          {error && (
            <div className="flex items-start gap-2 p-3 border border-brand-bad">
              <AlertCircle className="w-4 h-4 text-brand-bad flex-shrink-0 mt-0.5" />
              <p className="text-sm text-brand-ink">{error}</p>
            </div>
          )}

          <button
            type="submit"
            disabled={isLoading}
            className="brand-button w-full mt-2 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isLoading ? ui.busy : ui.submit}
          </button>
        </form>

        <div className="relative my-6">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-brand-line" />
          </div>
          <div className="relative flex justify-center text-xs">
            <span className="bg-brand-surface px-2 text-brand-muted">
              {ui.or}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() =>
            signIn('google', { callbackUrl: signedInPath(locale, cameFrom()) })
          }
          className="brand-button-secondary w-full"
        >
          <svg className="w-4 h-4" viewBox="0 0 24 24">
            <path
              fill="#4285F4"
              d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
            />
            <path
              fill="#34A853"
              d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
            />
            <path
              fill="#FBBC05"
              d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
            />
            <path
              fill="#EA4335"
              d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
            />
          </svg>
          {ui.google}
        </button>
      </div>
    </div>
  );
}
