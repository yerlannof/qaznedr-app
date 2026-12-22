import { unstable_cache } from 'next/cache';
import copyFile from '@/data/leads-copy.json';
import { loadPublishedLeads } from '@/lib/leads/published';

export interface SitemapLead {
  code: string;
  mineral: string | null;
}

// Reads the shared list, not our own live /api/leads: on 21.12.2026 the API
// answered 503, so no build of the site could finish — not even the fix.
// The list is complete or throws; an exception during revalidation preserves
// the last successful snapshot. The snapshot outlives a deployment, so its key
// carries the time of the shipped copy: a release that withdraws a card must
// not list it for another hour.
export const loadSitemapLeads = unstable_cache(
  async (): Promise<SitemapLead[]> =>
    (await loadPublishedLeads()).rows.map(({ code, mineral }) => ({
      code,
      mineral,
    })),
  ['sitemap-published-leads-v3', copyFile.at],
  { revalidate: 3600 }
);
