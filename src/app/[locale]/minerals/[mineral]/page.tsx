import { cache } from 'react';
import Link from 'next/link';
import PageHero from '@/components/home/PageHero';
import { SPECIMENS, type SpecimenKey } from '@/lib/brand/photos';
import { SECTION_ART } from '@/lib/brand/art';
import { notFound } from 'next/navigation';
import Navigation from '@/components/layouts/Navigation';
import Footer from '@/components/layouts/Footer';
import LeadCard from '@/components/cards/LeadCard';
import ShowcaseList, { legacyLeads } from '@/components/showcase/ShowcaseList';
import { getContactConfig } from '@/lib/config/contacts';
import ClosingCta from '@/components/features/ClosingCta';
import MetalPrices from '@/components/minerals/MetalPrices';
import { mineralHub, hubMineralName, MINERAL_HUBS } from '@/lib/leads/minerals';
import { listPublishedLeads } from '@/lib/leads/public-queries';
import { getServerTranslation } from '@/lib/i18n/translations';
import { buildPageMetadata } from '@/lib/seo/metadata';
import { breadcrumbJsonLd } from '@/lib/seo/article-jsonld';
import { toLocale, localeUrl, HREFLANG } from '@/lib/seo/site';
import { GUIDE, insightHref } from '@/lib/insights/registry';

// A card taken off the showcase must leave the hub within 5 minutes. On
// Vercel an ISR page is served stale to the first visitor after any idle gap
// (08.12: 38–43 min), so the hub renders per request and only Vercel's CDN
// keeps it, for at most 5 minutes and never stale (next.config.mjs headers).
export const dynamic = 'force-dynamic';
type Props = { params: Promise<{ locale: string; mineral: string }> };
const GOLD_GUIDE_KEYS = [
  'geologicalMap',
  'eastKazakhstanGoldMap',
  'satelliteGoldMap',
] as const;

// One query per render for both the metadata and the page.
const loadHub = cache((mineral: string) =>
  listPublishedLeads({ mineral, limit: 24 })
);

export async function generateMetadata({ params }: Props) {
  const { locale: raw, mineral } = await params;
  if (!mineralHub(mineral)) notFound();
  const locale = toLocale(raw);
  const { t } = getServerTranslation(locale);
  const name = hubMineralName(mineral, locale);
  const meta = { mineral: name, text: t('leadsCatalog.valueProp2') };
  const { total } = await loadHub(mineral);
  const metadata = buildPageMetadata({
    locale,
    path: `/minerals/${mineral}`,
    title: t('minerals.hubMetaTitle', meta),
    description: t('minerals.hubDescription', meta),
  });
  // A hub without published cards is an empty list: keep it out of the index
  // (and out of sitemap.xml) but let crawlers follow its links.
  return total > 0
    ? metadata
    : { ...metadata, robots: { index: false, follow: true } };
}

export default async function MineralPage({ params }: Props) {
  const { locale: raw, mineral } = await params;
  if (!mineralHub(mineral)) notFound();
  const locale = toLocale(raw);
  const { t } = getServerTranslation(locale);
  const { leads, total } = await loadHub(mineral);
  const name = hubMineralName(mineral, locale);
  const title = t('minerals.hubTitle', { mineral: name });
  const description = t('minerals.hubDescription', {
    mineral: name,
    text: t('leadsCatalog.valueProp2'),
  });
  const path = `/minerals/${mineral}`;
  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: title,
      url: localeUrl(locale, path),
      inLanguage: HREFLANG[locale],
      description,
      mainEntity: {
        '@type': 'ItemList',
        itemListElement: leads.map((lead, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          url: localeUrl(locale, `/leads/${lead.code}`),
        })),
      },
    },
    breadcrumbJsonLd([
      { name: t('navigation.home'), url: localeUrl(locale) },
      {
        name: t('leadDetail.breadcrumbLeads'),
        url: localeUrl(locale, '/leads'),
      },
      { name, url: localeUrl(locale, path) },
    ]),
  ];
  return (
    <>
      <Navigation overlay />
      <PageHero
        locale={locale}
        compact
        src={SPECIMENS[mineral as SpecimenKey] ?? SECTION_ART.core}
        title={title}
        lede={t('leadsCatalog.valueProp2')}
        label={t('homeV2.illustration')}
      >
        <Link
          href={`/${locale}/leads`}
          className="order-first inline-flex min-h-11 w-max items-center text-sm underline underline-offset-4 text-brand-chalk/85"
        >
          {t('leadDetail.breadcrumbLeads')}
        </Link>
      </PageHero>
      <div className="bg-brand-bg text-brand-ink">
        <nav
          aria-label={t('listingsFilters.mineral')}
          className="brand-container flex flex-wrap gap-x-6 gap-y-2 pt-8"
        >
          {MINERAL_HUBS.map((hub) => (
            <Link
              key={hub.slug}
              href={`/${locale}/minerals/${hub.slug}`}
              prefetch={false}
              aria-current={hub.slug === mineral ? 'page' : undefined}
              className="brand-focus inline-flex min-h-11 items-center underline underline-offset-4 aria-[current=page]:font-semibold aria-[current=page]:no-underline"
            >
              {hubMineralName(hub.slug, locale)}
            </Link>
          ))}
        </nav>
        <section className="brand-container py-12 lg:py-16">
          <p className="mb-6 text-brand-muted">
            {t('leadsCatalog.foundCount', { count: total })}
          </p>
          {leads.length ? (
            <>
              <ShowcaseList
                leads={leads}
                locale={locale}
                contacts={getContactConfig()}
                overview={false}
              />
              {legacyLeads(leads).length > 0 && (
                <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                  {legacyLeads(leads).map((lead) => (
                    <LeadCard key={lead.code} lead={lead} locale={locale} />
                  ))}
                </div>
              )}
            </>
          ) : (
            <p className="py-10 border-y border-brand-line">
              {t('leadsCatalog.emptyTitle')}
            </p>
          )}
          <Link
            className="brand-button-secondary mt-8"
            href={`/${locale}/leads?mineral=${mineral}`}
          >
            {t('leadDetail.breadcrumbLeads')} · {name}
          </Link>
        </section>
        <MetalPrices
          symbols={mineralHub(mineral)?.symbols ?? []}
          locale={locale}
        />
        <section className="brand-container py-12 border-t border-brand-line">
          <h2 className="font-serif text-3xl">
            {t('leadDetail.howItWorksHeading')}
          </h2>
          <ol className="mt-8 grid gap-8 md:grid-cols-2">
            {[1, 2, 3, 4].map((n) => (
              <li
                key={n}
                className="border-t border-brand-line pt-4 leading-relaxed"
              >
                <span className="block mb-3 text-brand-muted">0{n}</span>
                {t(`leadDetail.howItWorksPoint${n}`)}
              </li>
            ))}
          </ol>
          <div className="mt-10 flex flex-wrap gap-x-8 gap-y-3">
            {mineral === 'gold' &&
              GOLD_GUIDE_KEYS.map((key) => (
                <Link
                  key={key}
                  className="brand-focus inline-flex min-h-11 items-center underline underline-offset-4"
                  href={insightHref(locale, GUIDE[key])}
                >
                  {t(`insights.links.${key}`)}
                </Link>
              ))}
            <Link
              className="brand-focus inline-flex min-h-11 items-center underline underline-offset-4"
              href={insightHref(locale, GUIDE.reserveClassification)}
            >
              {t('insights.links.reserveClassification')}
            </Link>
            <Link
              className="brand-focus inline-flex min-h-11 items-center underline underline-offset-4"
              href={`/${locale}/faq`}
            >
              {t('footerNav.info.faq')}
            </Link>
          </div>
        </section>
        <ClosingCta locale={locale} variant="brand" />
      </div>
      <Footer />
      {jsonLd.map((data, i) => (
        <script
          key={i}
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(data).replace(/</g, '\\u003c'),
          }}
        />
      ))}
    </>
  );
}
