import 'server-only';
import { createPublicClient, createServiceClient } from '@/lib/supabase/server';
import type { LeadTeaser, LeadType } from './types';
import { mineralHub, matchesMineral } from './minerals';
import { loadPublishedLeads } from './published';

// Leads tables aren't in database.types.ts yet → cast the query builder to any
// (matches the existing codebase convention). The anon client + RLS guarantees
// only status='PUBLISHED' rows and only the allow-listed teaser columns ship out.

export interface LeadListFilters {
  region?: string;
  tier?: string;
  type?: LeadType;
  mineral?: string;
  exclusivity?: string;
  freeOnly?: boolean;
  available?: boolean; // exclude SOLD
  sort?: 'newest' | 'value_desc' | 'confidence_desc';
  page?: number;
  limit?: number;
}

export interface LeadListResult {
  leads: LeadTeaser[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

/** Highest first, empty last; equal values keep the default showcase order. */
const byValue =
  (key: 'fair_value_max_usd_m' | 'confidence') =>
  (a: LeadTeaser, b: LeadTeaser): number => {
    const x = a[key] ?? -Infinity;
    const y = b[key] ?? -Infinity;
    return x === y ? 0 : y - x;
  };

export async function listPublishedLeads(
  f: LeadListFilters = {}
): Promise<LeadListResult> {
  const limit = Math.min(f.limit ?? 24, 50); // hard cap — no bulk dump
  const page = Math.max(f.page ?? 1, 1);
  const offset = (page - 1) * limit;
  const hub = f.mineral ? mineralHub(f.mineral) : undefined;
  const type =
    f.type && ['placer', 'bedrock', 'other'].includes(f.type) ? f.type : null;

  // The shared list already has the default order: showcase cards keep the
  // delivered package order (gold first); the contract forbids re-sorting by
  // how impressive a number looks.
  const rows = (await loadPublishedLeads()).rows.filter(
    (r) =>
      (!f.region || r.region === f.region) &&
      (!f.tier || r.tier === f.tier) &&
      (!type || r.type === type) &&
      (!f.mineral ||
        (hub
          ? !!r.mineral && matchesMineral(r.mineral, f.mineral)
          : r.mineral === f.mineral)) &&
      (!f.exclusivity || r.exclusivity === f.exclusivity) &&
      (!f.freeOnly || (r.license_status ?? '').toUpperCase().includes('FREE'))
  );
  if (f.sort === 'value_desc') rows.sort(byValue('fair_value_max_usd_m'));
  else if (f.sort === 'confidence_desc') rows.sort(byValue('confidence'));

  return {
    leads: rows.slice(offset, offset + limit),
    total: rows.length,
    page,
    limit,
    totalPages: Math.ceil(rows.length / limit),
  };
}

/**
 * Every published showcase card for the /leads catalogue, in the default
 * showcase order. The catalogue filters, counts and orders in memory, so it
 * needs the whole set; the public 50-row cap of listPublishedLeads protects
 * /api/leads and must not silently truncate the page (09.12: 61 published,
 * 50 shown).
 */
export async function listCatalogShowcaseLeads(): Promise<LeadTeaser[]> {
  return [...(await loadPublishedLeads()).rows];
}

/**
 * null means "no such published card". While the database is down that is
 * unknown, so a code missing from the copy throws (a temporary 500): a 404
 * would tell search engines that the page is gone.
 */
export async function getPublishedLeadByCode(
  code: string
): Promise<LeadTeaser | null> {
  const { rows, live } = await loadPublishedLeads();
  const lead = rows.find((r) => r.code === code);
  if (!lead && !live) throw new Error('Unable to load area');
  return lead ?? null;
}

/** Distinct regions present among published leads (for filter dropdown). */
export async function listLeadRegions(): Promise<string[]> {
  const supabase = createPublicClient();
  const { data } = await (supabase as any)
    .from('leads')
    .select('region')
    .eq('status', 'PUBLISHED');
  const set = new Set<string>();
  for (const r of (data ?? []) as { region: string | null }[]) {
    if (r.region) set.add(r.region);
  }
  return Array.from(set).sort();
}

/**
 * A showcase card that was live and then withdrawn gets a neutral notice on
 * its old address (geobase contract): no reason, no "occupied". Codes that
 * were never published stay a plain 404. ARCHIVED rows are invisible to anon,
 * so this server-only check reads with the service role.
 */
export async function isWithdrawnShowcase(code: string): Promise<boolean> {
  if (!/^QN-\d{2,}$/.test(code)) return false;
  const supabase = await createServiceClient();
  const { data, error } = await (supabase as any)
    .from('leads')
    .select('code')
    .eq('code', code)
    .eq('status', 'ARCHIVED')
    .not('published_at', 'is', null)
    .not('showcase', 'is', null)
    .maybeSingle();
  // Unknown is not "never published": the caller would answer 404.
  if (error) throw new Error('Unable to load area');
  return !!data;
}
