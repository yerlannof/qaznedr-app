'use client';

import Link from 'next/link';
import { Plus } from 'lucide-react';
import { safeTrack } from '@/lib/analytics/events';
import type { PostListingPlace } from './PostListingCta';

/** The two buttons of the band; strings come from the server (no dictionary in the browser). */
export default function PostListingActions({
  locale,
  place,
  button,
  whatsapp,
  whatsappHref,
}: {
  locale: string;
  place: PostListingPlace;
  button: string;
  whatsapp: string;
  whatsappHref: string | null;
}) {
  return (
    <div className="flex flex-wrap gap-3">
      <Link
        href={`/${locale}/equipment/new`}
        className="brand-button brand-focus"
        onClick={() => safeTrack('equipment_cta_click', { locale, place })}
      >
        <Plus aria-hidden className="size-[18px]" strokeWidth={1.6} />
        {button}
      </Link>
      {whatsappHref && (
        <a
          href={whatsappHref}
          target="_blank"
          rel="noopener noreferrer"
          className="brand-button-secondary brand-focus"
          onClick={() =>
            safeTrack('click_whatsapp', {
              locale,
              place: `post_listing_${place}`,
            })
          }
        >
          {whatsapp}
        </a>
      )}
    </div>
  );
}
