'use client';

import { useI18n } from '@/contexts';
import { i18nConfig, type Locale } from '@/lib/utils/i18n.config';

export function LanguageSwitcher() {
  const { locale, setLocale } = useI18n();

  return (
    <div className="relative inline-block text-left">
      <select
        value={locale}
        onChange={(e) => setLocale(e.target.value as Locale)}
        aria-label="Выбрать язык"
        className="block w-full min-h-[44px] px-4 py-2 text-sm font-medium text-brand-ink bg-brand-surface border border-brand-line rounded-md shadow-sm hover:bg-brand-bg focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-brand-focus"
      >
        {i18nConfig.locales.map((lng) => (
          <option key={lng} value={lng}>
            {i18nConfig.localeLabels[lng]}
          </option>
        ))}
      </select>
    </div>
  );
}
