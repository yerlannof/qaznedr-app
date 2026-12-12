'use client';

import { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import Navigation from '@/components/layouts/Navigation';
import ListingCard from '@/components/cards/ListingCard';
import { favoritesApi } from '@/lib/api/favorites';
import type { KazakhstanDeposit } from '@/lib/types/listing';
import Link from 'next/link';
import { Lock, AlertTriangle, Heart } from 'lucide-react';

export default function FavoritesPage() {
  const { data: session } = useSession();
  const [favorites, setFavorites] = useState<KazakhstanDeposit[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const loadFavorites = async () => {
      if (!session) {
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        const favoriteDeposits = await favoritesApi.getFavorites();
        setFavorites(favoriteDeposits);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Произошла ошибка');
      } finally {
        setLoading(false);
      }
    };

    loadFavorites();
  }, [session]);

  if (!session) {
    return (
      <div className="min-h-screen bg-brand-bg">
        <Navigation />
        <div className="pt-16 flex items-center justify-center min-h-screen">
          <div className="text-center">
            <Lock className="w-16 h-16 mx-auto mb-4 text-brand-muted" />
            <h1 className="text-2xl font-bold text-brand-ink mb-4">
              Необходима авторизация
            </h1>
            <p className="text-brand-muted mb-6">
              Войдите в систему, чтобы просматривать избранные объявления.
            </p>
            <Link
              href="/auth/login"
              className="bg-brand-pill text-brand-pill-ink px-6 py-3 rounded-lg font-medium hover:opacity-90 transition-colors"
            >
              Войти в систему
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-brand-bg">
      <Navigation />

      {/* Header */}
      <div className="bg-brand-surface border-b border-brand-hair pt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <h1 className="text-3xl font-bold text-brand-ink mb-4">
            Избранные объявления
          </h1>
          <p className="text-brand-muted">
            {loading
              ? 'Загрузка...'
              : `${favorites.length} объявлений в избранном`}
          </p>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {loading && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="bg-brand-surface rounded-lg shadow-sm border border-brand-hair p-6 animate-pulse"
              >
                <div className="h-4 bg-brand-hair rounded mb-4"></div>
                <div className="h-3 bg-brand-hair rounded mb-2"></div>
                <div className="h-3 bg-brand-hair rounded mb-4 w-2/3"></div>
                <div className="h-8 bg-brand-hair rounded"></div>
              </div>
            ))}
          </div>
        )}

        {error && (
          <div className="text-center py-12">
            <AlertTriangle className="w-16 h-16 mx-auto mb-4 text-brand-muted" />
            <h3 className="text-lg font-medium text-brand-ink mb-2">
              Ошибка загрузки
            </h3>
            <p className="text-brand-muted mb-4">{error}</p>
            <button
              onClick={() => window.location.reload()}
              className="px-4 py-2 bg-brand-pill text-brand-pill-ink rounded-lg hover:opacity-90 transition-colors"
            >
              Попробовать снова
            </button>
          </div>
        )}

        {!loading && !error && favorites.length === 0 && (
          <div className="text-center py-16">
            <Heart className="w-16 h-16 mx-auto mb-4 text-brand-muted" />
            <h3 className="text-xl font-semibold text-brand-muted mb-2">
              Пока нет избранных объявлений
            </h3>
            <p className="text-brand-muted mb-6 max-w-md mx-auto">
              Просматривайте объявления и добавляйте понравившиеся в избранное,
              чтобы видеть их здесь.
            </p>
            <Link
              href="/listings"
              className="bg-brand-pill text-brand-pill-ink px-6 py-3 rounded-lg font-medium hover:opacity-90 transition-colors"
            >
              Перейти к каталогу
            </Link>
          </div>
        )}

        {!loading && !error && favorites.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {favorites.map((deposit) => (
              <ListingCard key={deposit.id} deposit={deposit} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
