import type { MetadataRoute } from 'next';
import { INSIGHTS } from '@/lib/insights/registry';
import { buildLanguageAlternates } from '@/lib/seo/metadata';
import { PUBLIC_PAGES } from '@/lib/seo/pages';
import { prospectingEnabled } from '@/lib/prospecting/flags';
import { listPublicPlots } from '@/lib/prospecting/plots';
import { plotPath } from '@/lib/prospecting/present';
import { LOCALES, localeUrl } from '@/lib/seo/site';
import { loadSitemapLeads } from '@/lib/seo/sitemap-leads';
import { MINERAL_HUBS, matchesMineral } from '@/lib/leads/minerals';
import { listPublishedOffers } from '@/lib/offers';
import { equipmentCatalogEnabled } from '@/lib/equipment-listings/flags';
import { listActiveForSitemap } from '@/lib/equipment-listings/catalog-repository';
import { listCompanies } from '@/lib/equipment-listings/companies';
import {
  companyCanonicalUrl,
  listingCanonicalUrl,
} from '@/lib/seo/equipment-seo';

export const revalidate = 3600;

/**
 * A new build has no previous sitemap to keep, so a database outage must not
 * stop it: the cards are left out until the next hourly run. At run time a
 * failed read still throws and the last complete sitemap stays.
 */
async function orNoneDuringBuild<T>(read: Promise<T[]>): Promise<T[]> {
  try {
    return await read;
  } catch (error) {
    if (process.env.NEXT_PHASE !== 'phase-production-build') throw error;
    console.error('[sitemap] equipment cards left out of this build');
    return [];
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // Throw on failed initial generation/revalidation. Returning fewer URLs with
  // 200 would replace a complete cached sitemap with a misleading success.
  const leads = await loadSitemapLeads();

  // A mineral hub without published cards is noindex (empty page), so only
  // hubs that list at least one card from the same snapshot go in.
  const filledHubs = new Set(
    MINERAL_HUBS.filter(({ slug }) =>
      leads.some((lead) => lead.mineral && matchesMineral(lead.mineral, slug))
    ).map(({ slug }) => `/minerals/${slug}`)
  );
  const listed = (page: string) => {
    if (page === '/prospecting') return prospectingEnabled();
    if (page.startsWith('/minerals/')) return filledHubs.has(page);
    return true;
  };

  const staticEntries: MetadataRoute.Sitemap = LOCALES.flatMap((locale) =>
    PUBLIC_PAGES.filter(listed).map((page) => ({
      url: localeUrl(locale, page),
      changeFrequency: 'weekly' as const,
      priority: page === '' ? 1.0 : 0.8,
      alternates: { languages: buildLanguageAlternates(page) },
    }))
  );

  const insightEntries: MetadataRoute.Sitemap = INSIGHTS.flatMap((entry) => {
    const path = `/insights/${entry.slug}`;
    return entry.locales.map((locale) => ({
      url: localeUrl(locale, path),
      lastModified: new Date(entry.updated),
      changeFrequency: 'monthly' as const,
      priority: 0.8,
      alternates: { languages: buildLanguageAlternates(path, entry.locales) },
    }));
  });

  const leadEntries: MetadataRoute.Sitemap = leads.flatMap(({ code }) =>
    LOCALES.map((locale) => ({
      url: localeUrl(locale, `/leads/${code}`),
      changeFrequency: 'weekly' as const,
      priority: 0.9,
      alternates: { languages: buildLanguageAlternates(`/leads/${code}`) },
    }))
  );

  // Asset cards ship with the code, so their list is always complete.
  const offerEntries: MetadataRoute.Sitemap = listPublishedOffers().flatMap(
    (offer) =>
      LOCALES.map((locale) => ({
        url: localeUrl(locale, `/offers/${offer.code}`),
        lastModified: new Date(offer.published_at),
        changeFrequency: 'weekly' as const,
        priority: 0.9,
        alternates: {
          languages: buildLanguageAlternates(`/offers/${offer.code}`),
        },
      }))
  );

  // Static licence data (src/lib/prospecting/plots.v1.json), no network.
  const plotEntries: MetadataRoute.Sitemap = listPublicPlots().flatMap((plot) =>
    LOCALES.map((locale) => ({
      url: localeUrl(locale, plotPath(plot.code)),
      changeFrequency: 'weekly' as const,
      priority: 0.8,
      alternates: { languages: buildLanguageAlternates(plotPath(plot.code)) },
    }))
  );

  // Closed until launch; once on, a failed read fails the sitemap like leads do.
  const equipmentEntries: MetadataRoute.Sitemap = equipmentCatalogEnabled()
    ? [
        ...LOCALES.map((locale) => ({
          url: localeUrl(locale, '/equipment'),
          changeFrequency: 'daily' as const,
          priority: 0.8,
          alternates: { languages: buildLanguageAlternates('/equipment') },
        })),
        // Author-written text is not translated: one URL each, in the
        // original language, and no hreflang (see equipment-seo.ts).
        ...(await orNoneDuringBuild(listCompanies('ACTIVE'))).map(
          (company) => ({
            url: companyCanonicalUrl(company.slug),
            lastModified: new Date(company.updatedAt),
            changeFrequency: 'weekly' as const,
            priority: 0.6,
          })
        ),
        ...(await orNoneDuringBuild(listActiveForSitemap())).map((listing) => ({
          url: listingCanonicalUrl(listing),
          lastModified: new Date(listing.updatedAt),
          changeFrequency: 'weekly' as const,
          priority: 0.7,
        })),
      ]
    : [];

  return [
    ...staticEntries,
    ...insightEntries,
    ...leadEntries,
    ...offerEntries,
    ...plotEntries,
    ...equipmentEntries,
  ];
}
