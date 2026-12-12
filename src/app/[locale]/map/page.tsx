'use client';

import { Suspense } from 'react';
import dynamic from 'next/dynamic';
import Navigation from '@/components/layouts/Navigation';
import { Map as MapIcon, Loader2 } from 'lucide-react';
import { useTranslation } from '@/hooks/useTranslation';

// Dynamic import for map component to avoid SSR issues
const ListingsMap = dynamic(
  () => import('@/components/features/maps/ListingsMap'),
  {
    ssr: false,
    loading: () => (
      <div className="w-full h-full flex items-center justify-center bg-brand-hair">
        <div className="text-center">
          <Loader2 className="w-8 h-8 text-brand-muted animate-spin mx-auto mb-2" />
          <p className="text-brand-muted">Загрузка карты...</p>
        </div>
      </div>
    ),
  }
);

export default function MapPage() {
  const { t } = useTranslation();

  return (
    <div className="h-screen flex flex-col">
      <Navigation />

      {/* Map Header */}
      <div className="bg-brand-surface border-b border-brand-hair px-4 py-3 mt-16">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2">
            <MapIcon className="w-5 h-5 text-brand-muted" />
            <h1 className="text-lg font-semibold text-brand-ink">
              {t('map.title')}
            </h1>
          </div>

          <div className="text-sm text-brand-muted">{t('map.subtitle')}</div>
        </div>
      </div>

      {/* Map Container */}
      <div className="flex-1 relative">
        <Suspense
          fallback={
            <div className="w-full h-full flex items-center justify-center bg-brand-hair">
              <div className="text-center">
                <Loader2 className="w-8 h-8 text-brand-muted animate-spin mx-auto mb-2" />
                <p className="text-brand-muted">{t('common.loading')}</p>
              </div>
            </div>
          }
        >
          <ListingsMap />
        </Suspense>
      </div>
    </div>
  );
}
