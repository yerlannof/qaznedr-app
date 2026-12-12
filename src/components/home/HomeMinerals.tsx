import { keepWords } from '@/lib/i18n/keep-words';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowUpRight, FileText } from 'lucide-react';
import { translate } from '@/lib/i18n/translations';
import { MINERAL_HUBS, hubMineralName } from '@/lib/leads/minerals';
import { leadMineralName } from '@/lib/seo/lead-metadata';
import type { Locale } from '@/lib/seo/site';
import { SPECIMENS, type SpecimenKey } from '@/lib/brand/photos';
import KitIcon from '@/components/brand/KitIcon';
import CoreStroke from '@/components/brand/CoreStroke';

/** Kit metal icons for the home mineral tiles (hub slug → sprite id). */
const MINERAL_ICON: Record<string, string> = {
  gold: 'metal-au',
  copper: 'metal-cu',
  'lead-zinc': 'metal-pbzn',
  tungsten: 'metal-w',
  molybdenum: 'metal-mo',
  iron: 'metal-fe',
  coal: 'metal-coal',
};
import type { ReportFragment } from '@/lib/leads/home';
import { commodityLabel, pickText } from '@/lib/leads/showcase';

/**
 * Commodity rail (design audit 10.12 п.5): links straight into the catalogue
 * filtered by the metal, each with the count that filter lists — no specimen
 * illustrations. A metal with nothing in the catalogue is left out; without
 * counts (database unavailable) every metal shows, with no made-up number.
 * Each tile carries the metal's illustration (Nano Banana 3, 11.12, Erlan's
 * word) with the small «Иллюстрация» label; it shows the look of the ore,
 * never a place.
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
      data-theme="dark"
      className="holding-section holding-dark pt-12 md:pt-16"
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
                className="qn-frame group flex h-full min-h-[112px] flex-col justify-between transition-colors hover:border-brand-ink"
              >
                {SPECIMENS[item.key as SpecimenKey] && (
                  <span className="relative block aspect-[4/3] overflow-hidden">
                    <Image
                      src={SPECIMENS[item.key as SpecimenKey]}
                      alt=""
                      fill
                      sizes="(min-width: 1024px) 170px, (min-width: 640px) 30vw, 45vw"
                      className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                    />
                    <span aria-hidden className="qn-cover-frame" />
                    <span className="absolute bottom-1.5 left-1.5 z-[2] bg-brand-slate/80 px-1.5 py-0.5 text-[10px] leading-none text-brand-chalk/85">
                      {t('homeV2.illustration')}
                    </span>
                  </span>
                )}
                {SPECIMENS[item.key as SpecimenKey] && (
                  <CoreStroke variant="seam" />
                )}
                <span className="flex flex-1 flex-col justify-between p-4">
                  <span className="flex items-center justify-between gap-2">
                    <span className="font-serif text-xl">{item.name}</span>
                    {MINERAL_ICON[item.key] ? (
                      <KitIcon
                        name={MINERAL_ICON[item.key]}
                        className="size-6 text-brand-accent"
                        title={item.symbol}
                      />
                    ) : (
                      <span className="text-xs text-brand-muted">
                        {item.symbol}
                      </span>
                    )}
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
                </span>
              </Link>
            </li>
          ))}
        </ul>
        {fragments.length > 0 && (
          <div className="mt-12 lg:mt-16" data-section="report-fragments">
            <p className="holding-eyebrow">{t('homeV2.fragmentsTitle')}</p>
            <ul className="mt-5 grid items-start gap-6 sm:grid-cols-3">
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
                        sizes="(min-width: 1024px) 380px, (min-width: 640px) 30vw, 90vw"
                        className="block h-auto w-full border border-brand-line/60 bg-brand-surface"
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
