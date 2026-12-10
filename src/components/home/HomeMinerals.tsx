import { keepWords } from '@/lib/i18n/keep-words';
import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { translate } from '@/lib/i18n/translations';
import { MINERAL_HUBS, hubMineralName } from '@/lib/leads/minerals';
import { leadMineralName } from '@/lib/seo/lead-metadata';
import type { Locale } from '@/lib/seo/site';

/**
 * Commodity rail (design audit 10.12 п.5): links straight into the catalogue
 * filtered by the metal, each with the count that filter lists — no specimen
 * illustrations. A metal with nothing in the catalogue is left out; without
 * counts (database unavailable) every metal shows, with no made-up number.
 */
export default function HomeMinerals({
  locale,
  counts,
  coal,
}: {
  locale: Locale;
  /** Per hub slug, from the home snapshot; undefined = unknown. */
  counts?: Record<string, number>;
  coal?: number;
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
      </div>
    </section>
  );
}
