import registryCount from '@/data/registry-count.json';

/**
 * «Ore objects in our registry» — one number for the home hero, the portal
 * hero and /about. It was typed by hand (7 152) in three places; now it is
 * src/data/registry-count.json, written only by the geobase script
 * scripts/site_registry_count.py from the live registry (rows whose commodity
 * names at least one metal; the filter and the registry hash are in the file).
 */
export const REGISTRY_ORE_OBJECTS: number = registryCount.count;

/** Deterministic digit grouping (no Intl: server and client must agree). */
export function groupDigits(value: number, locale: string): string {
  return String(value).replace(
    /\B(?=(\d{3})+(?!\d))/g,
    locale === 'ru' || locale === 'kz' ? ' ' : ','
  );
}
