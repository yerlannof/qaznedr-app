'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Pickaxe, Wrench, Briefcase } from 'lucide-react';
import { useTranslation } from '@/hooks/useTranslation';

type ProfileType = 'subsoil_user' | 'service_provider' | 'investor';

interface ProfileCard {
  type: ProfileType;
  icon: React.ComponentType<{ className?: string }>;
  titleKey: string;
  descriptionKey: string;
  fallbackTitle: string;
  fallbackDescription: string;
}

const profileCards: ProfileCard[] = [
  {
    type: 'subsoil_user',
    icon: Pickaxe,
    titleKey: 'profile.type.subsoilUser',
    descriptionKey: 'profile.type.subsoilUserDesc',
    fallbackTitle: 'Недропользователь',
    fallbackDescription:
      'Владелец лицензий на добычу или разведку полезных ископаемых',
  },
  {
    type: 'service_provider',
    icon: Wrench,
    titleKey: 'profile.type.serviceProvider',
    descriptionKey: 'profile.type.serviceProviderDesc',
    fallbackTitle: 'Поставщик услуг',
    fallbackDescription:
      'Компания, оказывающая услуги в области недропользования',
  },
  {
    type: 'investor',
    icon: Briefcase,
    titleKey: 'profile.type.investor',
    descriptionKey: 'profile.type.investorDesc',
    fallbackTitle: 'Инвестор / Покупатель',
    fallbackDescription:
      'Инвестор или покупатель минеральных ресурсов и лицензий',
  },
];

export default function ProfileTypeSelector() {
  const [selected, setSelected] = useState<ProfileType | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  const { t, locale } = useTranslation();

  const getLabel = (key: string, fallback: string): string => {
    const translated = t(key);
    return translated === key ? fallback : translated;
  };

  const handleSubmit = async () => {
    if (!selected) return;

    setIsSubmitting(true);
    setError(null);

    try {
      const response = await fetch('/api/profile/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profile_type: selected }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to save profile type');
      }

      router.push(`/${locale}/dashboard`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'An unexpected error occurred'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-12">
      <div className="text-center mb-10">
        <h1 className="font-serif text-3xl font-light text-brand-ink mb-3">
          {getLabel('profile.setup.title', 'Выберите тип профиля')}
        </h1>
        <p className="text-brand-muted text-lg">
          {getLabel(
            'profile.setup.subtitle',
            'Это поможет нам настроить платформу под ваши потребности'
          )}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        {profileCards.map((card) => {
          const isSelected = selected === card.type;
          return (
            <button
              key={card.type}
              onClick={() => setSelected(card.type)}
              className={`brand-focus relative flex flex-col items-center text-center p-6 border-2 transition-colors cursor-pointer ${
                isSelected
                  ? 'border-brand-accent bg-brand-surface'
                  : 'border-brand-line bg-brand-surface hover:border-brand-ink'
              }`}
            >
              <card.icon className="w-10 h-10 mb-4 text-brand-ink" />
              <h3 className="text-lg font-semibold mb-2 text-brand-ink">
                {getLabel(card.titleKey, card.fallbackTitle)}
              </h3>
              <p className="text-sm text-brand-muted">
                {getLabel(card.descriptionKey, card.fallbackDescription)}
              </p>
              {isSelected && (
                <div className="absolute top-3 right-3 w-6 h-6 bg-brand-accent rounded-full flex items-center justify-center">
                  <svg
                    className="w-4 h-4 text-brand-deep"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={3}
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M5 13l4 4L19 7"
                    />
                  </svg>
                </div>
              )}
            </button>
          );
        })}
      </div>

      {error && (
        <div className="mb-6 p-4 border border-brand-bad text-brand-ink text-sm text-center">
          {error}
        </div>
      )}

      <div className="flex justify-center">
        <button
          onClick={handleSubmit}
          disabled={!selected || isSubmitting}
          className={`brand-button px-8 ${
            selected && !isSubmitting
              ? 'cursor-pointer'
              : 'opacity-50 cursor-not-allowed'
          }`}
        >
          {isSubmitting
            ? getLabel('common.loading', 'Загрузка...')
            : getLabel('profile.setup.continue', 'Продолжить')}
        </button>
      </div>
    </div>
  );
}
