'use client';

import { useState } from 'react';
import { useAuth } from '@/lib/hooks/useAuth';
import Link from 'next/link';
import { useTranslation } from '@/hooks/useTranslation';
import { signIn } from 'next-auth/react';
import {
  AlertCircle,
  Pickaxe,
  Briefcase,
  Wrench,
  ArrowLeft,
} from 'lucide-react';

type ProfileType = 'subsoil_user' | 'investor' | 'service_provider';

const ROLE_CARDS: Array<{
  type: ProfileType;
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
}> = [
  {
    type: 'subsoil_user',
    icon: Pickaxe,
    title: 'Я продаю',
    description: 'Владелец лицензий — продаю или ищу покупателей на участки',
  },
  {
    type: 'investor',
    icon: Briefcase,
    title: 'Я инвестирую',
    description: 'Инвестор или покупатель — ищу проекты для вложений',
  },
  {
    type: 'service_provider',
    icon: Wrench,
    title: 'Я предлагаю услуги',
    description: 'Геология, бурение, разведка — предлагаю услуги отрасли',
  },
];

export default function RegisterPage() {
  const [step, setStep] = useState<'role' | 'form'>('role');
  const [profileType, setProfileType] = useState<ProfileType | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const { register } = useAuth();
  const { locale } = useTranslation();

  const selectRole = (type: ProfileType) => {
    setProfileType(type);
    setStep('form');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (password !== confirmPassword) {
      setError('Пароли не совпадают');
      return;
    }

    if (password.length < 8) {
      setError('Пароль должен содержать минимум 8 символов');
      return;
    }

    if (
      !/[A-Z]/.test(password) ||
      !/[a-z]/.test(password) ||
      !/[0-9]/.test(password)
    ) {
      setError('Пароль должен содержать заглавную, строчную буквы и цифру');
      return;
    }

    setIsLoading(true);
    const result = await register(
      email,
      password,
      name,
      profileType ?? undefined
    );

    if (!result.success) {
      setError(result.error || 'Ошибка регистрации');
    }

    setIsLoading(false);
  };

  const handleGoogle = () => {
    signIn('google', {
      callbackUrl: profileType
        ? `/${locale}/auth/profile-setup?type=${profileType}`
        : `/${locale}/auth/profile-setup`,
    });
  };

  if (step === 'role') {
    return (
      <div className="min-h-screen flex items-center justify-center px-4 py-12 bg-brand-bg">
        <div className="w-full max-w-3xl">
          <div className="text-center mb-8">
            <h1 className="text-2xl font-semibold tracking-tight text-brand-ink">
              Расскажите о себе
            </h1>
            <p className="mt-2 text-sm text-brand-muted">
              Это поможет настроить платформу под ваши задачи
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {ROLE_CARDS.map((card) => {
              const Icon = card.icon;
              return (
                <button
                  key={card.type}
                  type="button"
                  onClick={() => selectRole(card.type)}
                  className="group flex flex-col items-start text-left p-6 rounded-xl border border-brand-hair bg-brand-surface hover:border-brand-ink hover:shadow-medium hover:-translate-y-0.5 transition-all duration-150"
                >
                  <div className="w-10 h-10 rounded-lg bg-brand-hair flex items-center justify-center mb-4 group-hover:bg-brand-pill transition-colors">
                    <Icon className="w-5 h-5 text-brand-ink group-hover:text-brand-pill-ink" />
                  </div>
                  <h3 className="text-base font-semibold text-brand-ink mb-1.5">
                    {card.title}
                  </h3>
                  <p className="text-sm text-brand-muted leading-relaxed">
                    {card.description}
                  </p>
                </button>
              );
            })}
          </div>

          <p className="mt-8 text-center text-sm text-brand-muted">
            Уже есть аккаунт?{' '}
            <Link
              href={`/${locale}/auth/login`}
              className="text-brand-accent hover:underline font-medium"
            >
              Войти
            </Link>
          </p>
        </div>
      </div>
    );
  }

  const selectedCard = ROLE_CARDS.find((c) => c.type === profileType);

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-12 bg-brand-bg">
      <div className="w-full max-w-md border border-brand-hair rounded-xl p-8 bg-brand-surface">
        <button
          type="button"
          onClick={() => setStep('role')}
          className="flex items-center gap-1.5 text-xs text-brand-muted hover:text-brand-ink mb-4 transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Изменить роль
        </button>

        {selectedCard && (
          <div className="flex items-center gap-2 mb-4 px-3 py-2 rounded-lg bg-brand-bg border border-brand-hair">
            <selectedCard.icon className="w-4 h-4 text-brand-ink" />
            <span className="text-xs font-medium text-brand-ink">
              {selectedCard.title}
            </span>
          </div>
        )}

        <h1 className="text-2xl font-semibold tracking-tight text-brand-ink">
          Создать аккаунт
        </h1>
        <p className="mt-2 text-sm text-brand-muted">
          Уже есть аккаунт?{' '}
          <Link
            href={`/${locale}/auth/login`}
            className="text-brand-accent hover:underline font-medium"
          >
            Войти
          </Link>
        </p>

        <form className="mt-6 flex flex-col gap-4" onSubmit={handleSubmit}>
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="name"
              className="text-xs font-medium uppercase tracking-wider text-brand-muted"
            >
              Имя (необязательно)
            </label>
            <input
              id="name"
              name="name"
              type="text"
              autoComplete="name"
              className="w-full px-3 py-2.5 border border-brand-hair rounded-lg text-sm text-brand-ink bg-brand-surface placeholder-brand-line focus:outline-none focus:ring-2 focus:ring-brand-focus focus:border-transparent transition-colors"
              placeholder="Иван Иванов"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="email"
              className="text-xs font-medium uppercase tracking-wider text-brand-muted"
            >
              Электронная почта
            </label>
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              required
              className="w-full px-3 py-2.5 border border-brand-hair rounded-lg text-sm text-brand-ink bg-brand-surface placeholder-brand-line focus:outline-none focus:ring-2 focus:ring-brand-focus focus:border-transparent transition-colors"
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
              Пароль
            </label>
            <input
              id="password"
              name="password"
              type="password"
              autoComplete="new-password"
              required
              className="w-full px-3 py-2.5 border border-brand-hair rounded-lg text-sm text-brand-ink bg-brand-surface placeholder-brand-line focus:outline-none focus:ring-2 focus:ring-brand-focus focus:border-transparent transition-colors"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <p className="text-xs text-brand-muted mt-0.5">
              Минимум 8 символов: заглавная, строчная, цифра
            </p>
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="confirm-password"
              className="text-xs font-medium uppercase tracking-wider text-brand-muted"
            >
              Подтвердить пароль
            </label>
            <input
              id="confirm-password"
              name="confirm-password"
              type="password"
              autoComplete="new-password"
              required
              className="w-full px-3 py-2.5 border border-brand-hair rounded-lg text-sm text-brand-ink bg-brand-surface placeholder-brand-line focus:outline-none focus:ring-2 focus:ring-brand-focus focus:border-transparent transition-colors"
              placeholder="••••••••"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
          </div>

          {error && (
            <div className="flex items-start gap-2 p-3 rounded-lg bg-brand-bad-tint border border-brand-bad">
              <AlertCircle className="w-4 h-4 text-brand-bad flex-shrink-0 mt-0.5" />
              <p className="text-sm text-brand-bad">{error}</p>
            </div>
          )}

          <button
            type="submit"
            disabled={isLoading}
            className="w-full py-2.5 px-4 bg-brand-pill text-brand-pill-ink rounded-lg font-medium text-sm hover:opacity-90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed mt-2"
          >
            {isLoading ? 'Создание аккаунта...' : 'Создать аккаунт'}
          </button>
        </form>

        <div className="relative my-6">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-brand-hair" />
          </div>
          <div className="relative flex justify-center text-xs">
            <span className="bg-brand-surface px-2 text-brand-muted">или</span>
          </div>
        </div>

        <button
          type="button"
          onClick={handleGoogle}
          className="w-full py-2.5 px-4 border border-brand-hair rounded-lg font-medium text-sm text-brand-ink bg-brand-surface dark:bg-transparent hover:bg-brand-bg transition-colors flex items-center justify-center gap-2"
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
          Продолжить с Google
        </button>
      </div>
    </div>
  );
}
