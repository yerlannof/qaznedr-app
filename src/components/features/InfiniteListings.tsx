'use client';

import { useInfiniteQuery } from '@tanstack/react-query';
import { useInView } from 'react-intersection-observer';
import { useEffect, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import ListingCard from '@/components/cards/ListingCard';
import SkeletonCard from '@/components/ui/SkeletonCard';
import { depositApi } from '@/lib/api/deposits';
import type { KazakhstanDeposit, SearchParams } from '@/lib/types/listing';
import { Loader2, AlertCircle, CheckCircle } from 'lucide-react';

interface InfiniteListingsProps {
  filters?: SearchParams['filters'];
  sortBy?: SearchParams['sortBy'];
  sortOrder?: SearchParams['sortOrder'];
  query?: string;
}

export default function InfiniteListings({
  filters,
  sortBy = 'createdAt',
  sortOrder = 'desc',
  query,
}: InfiniteListingsProps) {
  const [totalLoaded, setTotalLoaded] = useState(0);
  const { ref, inView } = useInView({
    threshold: 0,
    rootMargin: '100px',
  });

  const {
    data,
    error,
    fetchNextPage,
    hasNextPage,
    isFetching,
    isFetchingNextPage,
    status,
  } = useInfiniteQuery({
    queryKey: ['listings', filters, sortBy, sortOrder, query],
    queryFn: async ({ pageParam = 1 }) => {
      const result = await depositApi.search({
        page: pageParam,
        limit: 12,
        filters,
        sortBy,
        sortOrder,
        query,
      });
      return result;
    },
    getNextPageParam: (lastPage, pages) => {
      const currentPage = pages.length;
      return currentPage < lastPage.totalPages ? currentPage + 1 : undefined;
    },
    initialPageParam: 1,
  });

  useEffect(() => {
    if (inView && hasNextPage && !isFetchingNextPage) {
      fetchNextPage();
    }
  }, [inView, hasNextPage, isFetchingNextPage, fetchNextPage]);

  useEffect(() => {
    if (data) {
      const total = data.pages.reduce(
        (acc, page) => acc + page.deposits.length,
        0
      );
      setTotalLoaded(total);
    }
  }, [data]);

  // Loading state for initial load
  if (status === 'pending') {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {[...Array(6)].map((_, i) => (
          <SkeletonCard key={i} />
        ))}
      </div>
    );
  }

  // Error state
  if (status === 'error') {
    return (
      <div className="flex flex-col items-center justify-center py-16">
        <AlertCircle className="w-16 h-16 text-brand-muted mb-4" />
        <h3 className="text-lg font-semibold text-brand-ink mb-2">
          Произошла ошибка при загрузке
        </h3>
        <p className="text-brand-muted mb-4">
          {error?.message || 'Не удалось загрузить объявления'}
        </p>
        <button
          onClick={() => window.location.reload()}
          className="px-4 py-2 bg-brand-pill text-brand-pill-ink rounded-lg hover:opacity-90 transition-colors"
        >
          Попробовать снова
        </button>
      </div>
    );
  }

  const allDeposits = data?.pages.flatMap((page) => page.deposits) || [];
  const totalCount = data?.pages[0]?.total || 0;

  // Empty state
  if (allDeposits.length === 0 && !isFetching) {
    return (
      <div className="flex flex-col items-center justify-center py-16">
        <div className="w-20 h-20 bg-brand-hair rounded-full flex items-center justify-center mb-4">
          <AlertCircle className="w-10 h-10 text-brand-muted" />
        </div>
        <h3 className="text-lg font-semibold text-brand-ink mb-2">
          Объявления не найдены
        </h3>
        <p className="text-brand-muted text-center max-w-md">
          Попробуйте изменить параметры поиска или фильтры для получения
          результатов
        </p>
      </div>
    );
  }

  return (
    <div>
      {/* Results count */}
      <div className="mb-6 flex items-center justify-between">
        <div>
          <p className="text-brand-ink font-medium">
            Найдено {totalCount} месторождений
          </p>
          <p className="text-sm text-brand-muted">
            Загружено {totalLoaded} из {totalCount}
          </p>
        </div>
        {isFetching && !isFetchingNextPage && (
          <div className="flex items-center gap-2 text-sm text-brand-muted">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Обновление...</span>
          </div>
        )}
      </div>

      {/* Listings grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <AnimatePresence mode="popLayout">
          {allDeposits.map((deposit) => (
            <div key={deposit.id}>
              <ListingCard deposit={deposit} />
            </div>
          ))}
        </AnimatePresence>
      </div>

      {/* Load more trigger */}
      <div ref={ref} className="mt-8 flex justify-center">
        {isFetchingNextPage && (
          <div className="flex flex-col items-center gap-3">
            <Loader2 className="w-8 h-8 animate-spin text-brand-muted" />
            <p className="text-sm text-brand-muted">Загрузка объявлений...</p>
          </div>
        )}

        {!hasNextPage && allDeposits.length > 0 && (
          <div className="flex items-center gap-2 px-4 py-2 bg-brand-hair rounded-lg">
            <CheckCircle className="w-5 h-5 text-brand-muted" />
            <p className="text-sm text-brand-muted">
              Все {totalCount} объявлений загружены
            </p>
          </div>
        )}
      </div>

      {/* Loading skeleton for smooth experience */}
      {hasNextPage && !isFetchingNextPage && (
        <div className="mt-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 opacity-30">
          {[...Array(3)].map((_, i) => (
            <SkeletonCard key={`skeleton-${i}`} />
          ))}
        </div>
      )}
    </div>
  );
}
