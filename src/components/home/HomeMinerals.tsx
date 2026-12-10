import { keepWords } from '@/lib/i18n/keep-words';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { translate } from '@/lib/i18n/translations';
import { MINERAL_HUBS, hubMineralName } from '@/lib/leads/minerals';
import { leadMineralName } from '@/lib/seo/lead-metadata';
import type { Locale } from '@/lib/seo/site';
import type { MineralScan } from '@/lib/leads/home';
import { pickText } from '@/lib/leads/showcase';

/**
 * Commodity rail (design audit 10.12 п.5): links straight into the catalogue
 * filtered by the metal, each with the count that filter lists — no specimen
 * illustrations. A metal with nothing in the catalogue is left out; without
 * counts (database unavailable) every metal shows, with no made-up number.
 * Step 4: a tile whose filter lists a card with a scan carries that card's
 * first report fragment — a real page, not an illustration; without one the
 * tile stays text only, with no empty frame.
 */
export default function HomeMinerals({
  locale,
  counts,
  coal,
  scans,
}: {
  locale: Locale;
  /** Per hub slug, from the home snapshot; undefined = unknown. */
  counts?: Record<string, number>;
  coal?: number;
  scans?: Record<string, MineralScan>;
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
                className="group flex h-full min-h-[112px] flex-col justify-between border border-brand-line/60 p-4 transition-colors hover:border-brand-chalk"
              >
                {scans?.[item.key] && (
                  <Image
                    src={`${scans[item.key].url}?v=${scans[item.key].v}`}
                    width={scans[item.key].width}
                    height={scans[item.key].height}
                    alt={pickText(scans[item.key].caption, locale).text}
                    unoptimized
                    data-scan={scans[item.key].code}
                    className="mb-4 block h-24 w-full border border-brand-line/60 bg-white object-cover object-left-top"
                  />
                )}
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
