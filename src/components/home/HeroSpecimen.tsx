import Image from 'next/image';
import Link from 'next/link';
import { ArrowUpRight, FileText } from 'lucide-react';
import ZoneMap from '@/components/showcase/ZoneMap';
import { translate } from '@/lib/i18n/translations';
import {
  commodityLabel,
  pickText,
  splitByproducts,
  splitHeadline,
  type Showcase,
} from '@/lib/leads/showcase';
import { showcaseRegionId } from '@/lib/leads/showcase-regions';
import type { Locale } from '@/lib/seo/site';

/**
 * The face of the home page is the product (design audit 10.12 п.5): one real
 * featured card — its number with the number's type, the first report fragment
 * exactly as delivered (no crop, no re-encoding, as in ScanFigure) and the
 * approximate zone on the oblast outline. Only approved card text is picked;
 * nothing is recomposed.
 */
export default function HeroSpecimen({
  card,
  locale,
}: {
  card: Showcase;
  locale: Locale;
}) {
  const t = (key: string, p?: Record<string, unknown>) =>
    translate(locale, key, p);
  const oblast = pickText(card.oblast, locale);
  const headline = pickText(card.headline, locale);
  const parts = splitHeadline(headline.text);
  // Large: the main metal only; by-products in a small line under it.
  const figure = splitByproducts(parts.value, locale);
  const label = commodityLabel(card.commodity, locale, card.commodity_ru);
  const scan = card.images[0];
  const caption = scan ? pickText(scan.caption, locale) : null;
  const href = `/${locale}/leads/${card.card_id}`;
  const map = (
    <ZoneMap
      zones={[card.zone]}
      highlight={showcaseRegionId(card.oblast.ru)}
      view="region"
      label={t('showcase.cardMapLabel', { oblast: oblast.text })}
      className="border border-brand-line/60 bg-brand-chalk/5"
    />
  );
  return (
    <figure
      data-hero="specimen"
      className="m-0 border border-brand-line/60 bg-brand-deep/90 p-5 backdrop-blur-sm sm:p-6"
    >
      <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm">
        <span className="bg-brand-pill px-2 py-0.5 font-semibold tracking-wide text-brand-pill-ink">
          {card.card_id}
        </span>
        <span className="font-semibold">{label}</span>
        <span lang={oblast.lang} className="text-brand-muted">
          {oblast.text}
        </span>
      </p>
      <p lang={headline.lang} className="mt-4">
        {parts.type ? (
          <>
            <span className="block text-xs text-brand-muted">{parts.type}</span>
            <span className="block font-serif text-[26px] leading-tight tabular-nums sm:text-[32px]">
              {figure.main}
            </span>
            {figure.rest && (
              <span className="mt-1 block text-sm tabular-nums text-brand-muted">
                {figure.rest}
              </span>
            )}
          </>
        ) : (
          <span className="block font-serif text-2xl leading-snug">
            {headline.text}
          </span>
        )}
      </p>
      {scan ? (
        <div className="mt-4 grid grid-cols-1 items-start gap-4 sm:grid-cols-[minmax(0,1fr)_150px]">
          <div className="min-w-0">
            <Image
              src={`${scan.url}?v=${scan.v}`}
              width={scan.width}
              height={scan.height}
              alt={caption!.text}
              unoptimized
              sizes="(min-width: 1024px) 260px, (min-width: 640px) 60vw, 90vw"
              className="block h-auto w-full border border-brand-line/60 bg-brand-surface"
            />
            <p
              lang={caption!.lang}
              className="mt-2 flex gap-1.5 text-xs leading-snug text-brand-muted"
            >
              <FileText aria-hidden className="mt-px size-3.5 shrink-0" />
              <span className="line-clamp-2">{caption!.text}</span>
            </p>
          </div>
          {/* On a phone the fragment takes the card's width (п.6: at 172 px
              its lines could not be read); the zone follows, narrower and
              never cropped. */}
          <div className="w-2/3 sm:w-auto">{map}</div>
        </div>
      ) : (
        // A card without a scan fragment: the zone alone, at full width.
        <div className="mt-4 max-h-[220px] overflow-hidden">{map}</div>
      )}
      <figcaption className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-brand-line/40 pt-4 text-xs text-brand-muted">
        <span>
          {t(scan ? 'homeV2.specimenNote' : 'homeV2.specimenNoteNoScan')}
        </span>
        <Link
          href={href}
          prefetch={false}
          className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-brand-ink underline underline-offset-4"
        >
          {t('showcase.more')}
          <ArrowUpRight aria-hidden className="size-4" />
        </Link>
      </figcaption>
    </figure>
  );
}
