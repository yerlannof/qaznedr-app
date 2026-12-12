'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { KazakhstanDeposit } from '@/lib/types/listing';
import { formatPrice, formatShortDate } from '@/lib/utils/format';
import { getMineralIcon } from '@/components/icons';
import { Badge } from '@/components/ui/badge';
import { getStatusMeta } from '@/lib/listings/listing-status';
import { MapPin, ShieldCheck } from 'lucide-react';
import { useTranslation } from '@/hooks/useTranslation';
import ShowInterestButton from './ShowInterestButton';

interface BaseListingCardProps {
  deposit: KazakhstanDeposit;
  /** Localized listing-type eyebrow, e.g. "Лицензия на разведку". */
  typeLabel: string;
  /** Optional secondary meta row (area, license expiry, reserves…). */
  meta?: ReactNode;
}

/**
 * Shared editorial card shell for every listing type. Owns the brand language
 * (gold accents, serif title + price), the equal-height layout, the
 * locale-prefixed link, and — critically — keeps the interactive
 * ShowInterestButton OUTSIDE the <Link> so the markup is valid and the tap
 * targets are unambiguous.
 */
export default function BaseListingCard({
  deposit,
  typeLabel,
  meta,
}: BaseListingCardProps) {
  const { locale } = useTranslation();
  const MineralIcon = getMineralIcon(deposit.mineral);
  const status = getStatusMeta(deposit.status);
  const href = `/${locale}/listings/${deposit.id}`;

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-xl border border-brand-hair bg-brand-surface shadow-subtle transition-all duration-200 hover:-translate-y-0.5 hover:border-gold/60 hover:shadow-medium dark:hover:border-gold/50">
      <Link
        href={href}
        className="flex flex-1 flex-col rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-gold/50"
      >
        {/* Header medallion */}
        <div className="relative flex h-44 items-center justify-center overflow-hidden bg-brand-bg">
          <div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-brand-surface shadow-subtle transition-transform duration-200 group-hover:scale-105">
            <MineralIcon
              className="h-10 w-10 text-gold-dark dark:text-gold-light"
              aria-hidden="true"
            />
          </div>

          <div className="absolute right-3 top-3 flex gap-1.5">
            <Badge variant={status.variant}>{status.label}</Badge>
            {deposit.verified && (
              <Badge variant="gold">
                <ShieldCheck className="mr-1 h-3 w-3" aria-hidden="true" />
                Проверено
              </Badge>
            )}
          </div>

          <div className="absolute bottom-3 left-3 inline-flex items-center gap-1 rounded-md border border-brand-hair bg-brand-surface-veil px-2 py-1 text-xs font-medium text-brand-ink backdrop-blur">
            <MapPin className="h-3 w-3" aria-hidden="true" />
            {deposit.region}
          </div>
        </div>

        {/* Content */}
        <div className="flex flex-1 flex-col p-4">
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium uppercase tracking-wider text-brand-muted">
              {typeLabel}
            </span>
            <span className="inline-flex items-center rounded-full border border-[rgba(200,162,75,0.25)] bg-[rgba(200,162,75,0.12)] px-2 py-0.5 text-xs font-medium text-gold-dark dark:text-gold-light">
              {deposit.mineral}
            </span>
          </div>

          <h3 className="mt-2 line-clamp-1 font-serif text-lg text-brand-ink">
            {deposit.title}
          </h3>

          {meta && (
            <div className="mt-2 flex items-center gap-3 text-xs text-brand-muted">
              {meta}
            </div>
          )}

          <div className="mt-auto flex items-baseline justify-between border-t border-brand-hair pt-3">
            <span className="font-serif text-2xl tabular-nums text-gold-dark dark:text-gold-light">
              {formatPrice(deposit.price)}
            </span>
            <span className="text-xs text-brand-muted">
              {formatShortDate(deposit.createdAt)}
            </span>
          </div>
        </div>
      </Link>

      {/* Action footer — sibling of the link, not nested inside it */}
      <div className="flex justify-end px-4 pb-4">
        <ShowInterestButton
          listingId={deposit.id}
          sellerId={(deposit as any).user_id}
        />
      </div>
    </article>
  );
}
