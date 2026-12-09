import {
  METAL_PRICES,
  formatChange,
  formatMonth,
  formatPrice,
  seriesFor,
  sparkPath,
  yearChange,
} from '@/lib/metal-prices';
import { translate } from '@/lib/i18n/translations';
import type { Locale } from '@/lib/seo/site';

const W = 120;
const H = 32;

/**
 * С6: world market price of the hub's metal — a monthly average from the
 * World Bank, the change over 12 months and a small line. Not a valuation of
 * any area; the source and its licence are named under the block.
 */
export default function MetalPrices({
  symbols,
  locale,
}: {
  symbols: readonly string[];
  locale: Locale;
}) {
  const series = seriesFor(symbols);
  if (!series.length) return null;
  const t = (key: string, params?: Record<string, string | number>) =>
    translate(locale, `metalPrices.${key}`, params);
  const month = formatMonth(METAL_PRICES.last_month, locale);
  return (
    <section
      data-metal-prices
      aria-labelledby="metal-prices"
      className="brand-container py-12 border-t border-brand-line"
    >
      <h2 id="metal-prices" className="font-serif text-3xl">
        {t('heading')}
      </h2>
      <p className="mt-3 text-brand-muted">{t('lede', { month })}</p>
      <dl className="mt-8 grid gap-6 md:grid-cols-2">
        {series.map((s) => {
          const last = s.points[s.points.length - 1];
          const change = yearChange(s.points);
          return (
            <div
              key={s.symbol}
              data-price={s.symbol}
              className="border-t border-brand-line pt-4"
            >
              <dt className="text-brand-muted">{t(`series.${s.symbol}`)}</dt>
              <dd className="mt-2 flex flex-wrap items-end justify-between gap-4">
                <span>
                  <span className="font-serif text-3xl tabular-nums">
                    {formatPrice(last.value, locale)}
                  </span>{' '}
                  <span className="text-brand-muted">
                    {t(`unit.${s.unit}`)}
                  </span>
                  {change !== null && (
                    <span className="block mt-1 text-sm text-brand-muted tabular-nums">
                      {t('change', {
                        change: formatChange(change, locale),
                      })}
                    </span>
                  )}
                </span>
                <svg
                  width={W}
                  height={H}
                  viewBox={`-1 -1 ${W + 2} ${H + 2}`}
                  role="img"
                  aria-label={t('sparkLabel', {
                    from: formatMonth(s.points[0].month, locale),
                    to: month,
                  })}
                >
                  <path
                    d={sparkPath(s.points, W, H)}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                  />
                </svg>
              </dd>
            </div>
          );
        })}
      </dl>
      <p className="mt-8 text-sm text-brand-muted leading-relaxed">
        {t('note')}{' '}
        <a
          className="underline underline-offset-4"
          href={METAL_PRICES.source_page}
          rel="noopener"
        >
          {t('source')}
        </a>{' '}
        (
        <a
          className="underline underline-offset-4"
          href={METAL_PRICES.licence_url}
          rel="noopener license"
        >
          {METAL_PRICES.licence}
        </a>
        ).
        {METAL_PRICES.review_url && (
          <>
            {' '}
            <a
              className="underline underline-offset-4"
              href={METAL_PRICES.review_url}
              rel="noopener"
              data-market-review
            >
              {t('review', {
                issue: formatMonth(METAL_PRICES.updated.slice(0, 7), locale),
              })}
            </a>
          </>
        )}
      </p>
    </section>
  );
}
