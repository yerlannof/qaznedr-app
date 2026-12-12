'use client';

import { Suspense, useState, useEffect, useCallback } from 'react';
import { useSession } from 'next-auth/react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import Navigation from '@/components/layouts/Navigation';
import { Badge } from '@/components/ui/badge';
import { useTranslation } from '@/hooks/useTranslation';
import { Plus, FileText, Eye, MapPin, Calendar } from 'lucide-react';

type TabKey = 'all' | 'active' | 'pending' | 'drafts';

const TABS: Array<{ key: TabKey; label: string; status?: string }> = [
  { key: 'all', label: 'Все' },
  { key: 'active', label: 'Активные', status: 'ACTIVE' },
  { key: 'pending', label: 'На модерации', status: 'PENDING_MODERATION' },
  { key: 'drafts', label: 'Черновики', status: 'DRAFT' },
];

interface Listing {
  id: string;
  title: string;
  type: string;
  mineral: string;
  region: string;
  city: string;
  status: string;
  createdAt: string;
  views: number;
  price: number | null;
  area: number;
}

interface PaginationInfo {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}

type BadgeVariant =
  | 'default'
  | 'blue'
  | 'success'
  | 'warning'
  | 'error'
  | 'secondary'
  | 'destructive'
  | 'outline';

const STATUS_BADGES: Record<string, { label: string; variant: BadgeVariant }> =
  {
    PENDING_MODERATION: { label: 'На проверке', variant: 'warning' },
    ACTIVE: { label: 'Опубликовано', variant: 'success' },
    REJECTED: { label: 'Отклонено', variant: 'error' },
    DRAFT: { label: 'Черновик', variant: 'default' },
  };

const TYPE_LABELS: Record<string, string> = {
  MINING_LICENSE: 'Лицензия на добычу',
  EXPLORATION_LICENSE: 'Лицензия на разведку',
  MINERAL_OCCURRENCE: 'Рудопроявление',
};

function StatusBadge({ status }: { status: string }) {
  const badge = STATUS_BADGES[status] || STATUS_BADGES.DRAFT;
  return <Badge variant={badge.variant}>{badge.label}</Badge>;
}

function formatDate(dateStr: string): string {
  if (!dateStr) return '';
  try {
    return new Date(dateStr).toLocaleDateString('ru-RU', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return dateStr;
  }
}

function SkeletonCard() {
  return (
    <div className="border border-brand-hair rounded-xl bg-brand-surface p-5 animate-pulse">
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <div className="h-5 bg-brand-hair rounded w-2/3 mb-3" />
          <div className="h-4 bg-brand-hair rounded w-1/3 mb-2" />
          <div className="h-3 bg-brand-hair rounded w-1/2" />
        </div>
        <div className="w-24 h-6 bg-brand-hair rounded" />
      </div>
    </div>
  );
}

export default function MyListingsPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-brand-bg">
          <Navigation />
        </div>
      }
    >
      <MyListingsContent />
    </Suspense>
  );
}

function MyListingsContent() {
  const { data: session, status: authStatus } = useSession();
  const { locale } = useTranslation();
  const searchParams = useSearchParams();
  const router = useRouter();
  const [listings, setListings] = useState<Listing[]>([]);
  const [pagination, setPagination] = useState<PaginationInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);

  const tabParam = searchParams.get('tab') as TabKey | null;
  const activeTab: TabKey =
    tabParam && TABS.some((t) => t.key === tabParam) ? tabParam : 'all';

  const setTab = (tab: TabKey) => {
    const params = new URLSearchParams(searchParams.toString());
    if (tab === 'all') params.delete('tab');
    else params.set('tab', tab);
    router.replace(`?${params.toString()}`);
    setPage(1);
  };

  const fetchListings = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const tabConfig = TABS.find((t) => t.key === activeTab);
      const statusParam = tabConfig?.status
        ? `&status=${tabConfig.status}`
        : '';
      const res = await fetch(
        `/api/my-listings?page=${page}&limit=10${statusParam}`
      );
      if (!res.ok) {
        if (res.status === 401) {
          setError('Необходима авторизация');
          return;
        }
        throw new Error('Ошибка загрузки');
      }
      const json = await res.json();
      if (json.success) {
        setListings(json.data.deposits);
        setPagination(json.data.pagination);
      } else {
        throw new Error(json.error || 'Ошибка загрузки');
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Произошла ошибка при загрузке'
      );
    } finally {
      setLoading(false);
    }
  }, [page, activeTab]);

  useEffect(() => {
    if (session) {
      fetchListings();
    }
  }, [session, fetchListings]);

  if (authStatus === 'loading') {
    return (
      <div className="min-h-screen bg-brand-bg">
        <Navigation />
        <div className="pt-20">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
            <div className="h-8 bg-brand-hair rounded w-48 mb-6 animate-pulse" />
            <div className="space-y-4">
              <SkeletonCard />
              <SkeletonCard />
              <SkeletonCard />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="min-h-screen bg-brand-bg">
        <Navigation />
        <div className="pt-20 flex items-center justify-center min-h-[60vh]">
          <div className="text-center px-4">
            <FileText className="w-12 h-12 text-brand-line mx-auto mb-4" />
            <h1 className="text-xl font-semibold tracking-tight text-brand-ink mb-2">
              Необходима авторизация
            </h1>
            <p className="text-sm text-brand-muted mb-6">
              Войдите, чтобы управлять своими объявлениями.
            </p>
            <Link
              href="/auth/login"
              className="inline-flex items-center px-5 py-2.5 bg-brand-pill text-brand-pill-ink rounded-lg font-medium hover:opacity-90 transition-colors text-sm"
            >
              Войти
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-brand-bg">
      <Navigation />

      <div className="pt-20">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          {/* Header */}
          <div className="flex items-center justify-between mb-6">
            <h1 className="text-2xl font-semibold tracking-tight text-brand-ink">
              Мои объявления
            </h1>
            <Link
              href={`/${locale}/listings/create`}
              className="inline-flex items-center gap-2 px-4 py-2 bg-brand-pill text-brand-pill-ink rounded-lg font-medium hover:opacity-90 transition-colors text-sm"
            >
              <Plus className="w-4 h-4" />
              Создать объявление
            </Link>
          </div>

          {/* Tabs */}
          <div className="flex items-center gap-1 mb-8 border-b border-brand-hair -mx-4 px-4 overflow-x-auto">
            {TABS.map((tab) => {
              const isActive = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setTab(tab.key)}
                  className={`relative px-4 py-3 text-sm font-medium whitespace-nowrap transition-colors ${
                    isActive
                      ? 'text-brand-ink'
                      : 'text-brand-muted hover:text-brand-ink'
                  }`}
                >
                  {tab.label}
                  {isActive && (
                    <span className="absolute -bottom-px left-0 right-0 h-0.5 bg-brand-pill" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Error state */}
          {error && (
            <div className="border border-brand-hair rounded-xl bg-brand-surface p-6 text-center mb-6">
              <p className="text-sm text-brand-muted mb-4">{error}</p>
              <button
                onClick={fetchListings}
                className="px-4 py-2 bg-brand-pill text-brand-pill-ink rounded-lg hover:opacity-90 transition-colors text-sm font-medium"
              >
                Попробовать снова
              </button>
            </div>
          )}

          {/* Loading state */}
          {loading && !error && (
            <div className="space-y-4">
              <SkeletonCard />
              <SkeletonCard />
              <SkeletonCard />
            </div>
          )}

          {/* Empty state */}
          {!loading && !error && listings.length === 0 && (
            <div className="border border-brand-hair rounded-xl bg-brand-surface p-12 text-center">
              <FileText className="w-12 h-12 text-brand-line mx-auto mb-4" />
              <h2 className="text-base font-semibold text-brand-ink mb-2">
                У вас пока нет объявлений
              </h2>
              <p className="text-sm text-brand-muted mb-6 max-w-sm mx-auto">
                Создайте первое объявление о продаже месторождения или лицензии
              </p>
              <Link
                href={`/${locale}/listings/create`}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-brand-pill text-brand-pill-ink rounded-lg font-medium hover:opacity-90 transition-colors text-sm"
              >
                <Plus className="w-4 h-4" />
                Создать объявление
              </Link>
            </div>
          )}

          {/* Listings list */}
          {!loading && !error && listings.length > 0 && (
            <div className="space-y-3">
              {listings.map((listing) => (
                <Link
                  key={listing.id}
                  href={`/${locale}/listings/${listing.id}`}
                  className="block border border-brand-hair rounded-xl bg-brand-surface p-5 hover:shadow-md transition-all group"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-3 mb-2">
                        <h3 className="text-sm font-semibold text-brand-ink group-hover:text-brand-accent transition-colors truncate">
                          {listing.title}
                        </h3>
                        <StatusBadge status={listing.status} />
                      </div>

                      <p className="text-xs text-brand-muted mb-3">
                        {TYPE_LABELS[listing.type] || listing.type}
                      </p>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-brand-muted">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3 h-3" />
                          {listing.region}
                        </span>
                        <span>{listing.mineral}</span>
                        <span className="inline-flex items-center gap-1">
                          <Eye className="w-3 h-3" />
                          {listing.views}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          {formatDate(listing.createdAt)}
                        </span>
                      </div>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}

          {/* Pagination */}
          {pagination && pagination.totalPages > 1 && (
            <div className="flex items-center justify-center gap-4 mt-8">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={!pagination.hasPrev}
                className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors ${
                  pagination.hasPrev
                    ? 'border border-brand-hair bg-brand-surface text-brand-ink hover:bg-brand-bg'
                    : 'bg-brand-hair text-brand-muted cursor-not-allowed'
                }`}
              >
                Назад
              </button>
              <span className="text-sm text-brand-muted">
                {pagination.page} / {pagination.totalPages}
              </span>
              <button
                onClick={() =>
                  setPage((p) => Math.min(pagination.totalPages, p + 1))
                }
                disabled={!pagination.hasNext}
                className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors ${
                  pagination.hasNext
                    ? 'border border-brand-hair bg-brand-surface text-brand-ink hover:bg-brand-bg'
                    : 'bg-brand-hair text-brand-muted cursor-not-allowed'
                }`}
              >
                Далее
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
