import { keepWords } from '@/lib/i18n/keep-words';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowUpRight, FileText } from 'lucide-react';
import { translate } from '@/lib/i18n/translations';
import { MINERAL_HUBS, hubMineralName } from '@/lib/leads/minerals';
import { leadMineralName } from '@/lib/seo/lead-metadata';
import type { Locale } from '@/lib/seo/site';
import type { ReportFragment } from '@/lib/leads/home';
import { commodityLabel, pickText } from '@/lib/leads/showcase';

/**
 * Commodity rail (design audit 10.12 п.5): links straight into the catalogue
 * filtered by the metal, each with the count that filter lists — no specimen
 * illustrations. A metal with nothing in the catalogue is left out; without
 * counts (database unavailable) every metal shows, with no made-up number.
 * Step 4: under the tiles, real report fragments from published cards, each
 * exactly as delivered (no crop) and linked to its card; without fragments
 * the row is not rendered, so there is no empty frame.
 */
export default function HomeMinerals({
  locale,
  counts,
  coal,
  fragments = [],
}: {
  locale: Locale;
  /** Per hub slug, from the home snapshot; undefined = unknown. */
  counts?: Record<string, number>;
  coal?: number;
  fragments?: ReportFragment[];
}) {
  const t = (key: string, p?: Record<string, unknown>) =>
    translate(locale, key, p);
  const known = counts && Object.keys(counts).length > 0;
  const items = [
    ...MINERAL_HUBS.map((hub) => ({
      key: hub.slug,
      name: hubMineralName(hub.slug, locale),
      symbol: hub.symbols.join(' '),
      href: `/${locale}/leads?mineral=${hub.slug}`,
      count: known ? (counts![hub.slug] ?? 0) : null,
    })),
    {
      key: 'coal',
      name: leadMineralName('COAL', locale),
      symbol: 'C',
      href: `/${locale}/leads?commodity=coal`,
      count: known ? (coal ?? 0) : null,
    },
  ].filter((item) => item.count === null || item.count > 0);
  return (
    <section
      className="holding-section holding-dark"
      aria-labelledby="home-minerals"
    >
      <div className="brand-container">
        <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-4 mb-10 lg:mb-14">
          <div>
            <span className="holding-eyebrow">
              {t('homeV2.mineralsEyebrow')}
            </span>
            <h2 id="home-minerals" className="holding-title mt-4">
              {keepWords(t('homeV2.mineralsTitle'), locale)}
            </h2>
          </div>
          {known && (
            <p className="text-sm text-brand-muted">
              {t('homeV2.mineralsLinkNote')}
            </p>
          )}
        </div>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-7 lg:gap-4">
          {items.map((item) => (
            <li key={item.key}>
              <Link
                href={item.href}
                prefetch={false}
                data-mineral={item.key}
                className="group flex min-h-[112px] flex-col justify-between border border-brand-line/60 p-4 transition-colors hover:border-brand-chalk"
              >
                <span className="flex items-baseline justify-between gap-2">
                  <span className="font-serif text-xl">{item.name}</span>
                  <span className="text-xs text-brand-muted">
                    {item.symbol}
                  </span>
                </span>
                <span className="mt-4 flex items-center justify-between gap-2 text-sm">
                  <span className="text-brand-muted">
                    {item.count !== null &&
                      t('homeV2.coalTile', { count: item.count })}
                  </span>
                  <ArrowUpRight
                    aria-hidden
                    className="size-4 shrink-0 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                  />
                </span>
              </Link>
            </li>
          ))}
        </ul>
        {fragments.length > 0 && (
          <div className="mt-12 lg:mt-16" data-section="report-fragments">
            <p className="holding-eyebrow">{t('homeV2.fragmentsTitle')}</p>
            <ul className="mt-5 grid items-start gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {fragments.map((f) => {
                const caption = pickText(f.caption, locale);
                return (
                  <li key={f.code}>
                    <Link
                      href={`/${locale}/leads/${f.code}`}
                      prefetch={false}
                      className="brand-focus group block"
                    >
                      <Image
                        src={`${f.url}?v=${f.v}`}
                        width={f.width}
                        height={f.height}
                        alt={caption.text}
                        unoptimized
                        loading="lazy"
                        sizes="(min-width: 1024px) 280px, (min-width: 640px) 45vw, 90vw"
                        className="block h-auto w-full border border-brand-line/60 bg-white"
                      />
                      <span className="mt-2 flex gap-1.5 text-xs leading-snug text-brand-muted">
                        <FileText
                          aria-hidden
                          className="mt-px size-3.5 shrink-0"
                        />
                        <span>
                          <span className="font-semibold text-brand-chalk">
                            {f.code}
                          </span>
                          {' · '}
                          {commodityLabel(f.commodity, locale, f.commodity_ru)}
                        </span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}
