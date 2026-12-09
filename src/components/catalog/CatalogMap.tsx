import Link from 'next/link';
import { KZ_MAP, KZ_REGION_SHAPES } from '@/lib/geo/kz-regions';
import { zonePath, type Zone } from '@/components/showcase/ZoneMap';
import { translate } from '@/lib/i18n/translations';
import type { Locale } from '@/lib/seo/site';

/**
 * Oblasts created in 2022 are drawn inside their pre-2022 outline (the map
 * grid is the 2017 one, see kz-regions.ts); a click selects both ids.
 */
const SHAPE_OF: Record<string, string> = {
  abai: 'east-kz',
  zhetysu: 'almaty-region',
  ulytau: 'karagandy',
};

export function shapeOf(regionId: string): string {
  return SHAPE_OF[regionId] ?? regionId;
}

/** Region ids (filter-config) whose objects fall inside one map outline. */
export function regionIdsOfShape(shapeId: string, present: string[]): string[] {
  return present.filter((r) => shapeOf(r) === shapeId);
}

const FILL_STEPS = [0, 14, 28, 44, 62];

function fillShare(n: number, max: number): number {
  if (!n || !max) return 0;
  const step = Math.min(4, Math.ceil((n / max) * 4));
  return FILL_STEPS[step];
}

/**
 * «Карта» view of the catalogue (С1). Oblast outlines shaded by how many
 * objects the list would show after picking that oblast (the same numbers
 * as the sidebar), each a plain link that sets the region filter; our finds
 * add their approved translucent circles. By the showcase contract: no
 * points, labels, coordinates or tile layer — nothing finer than an oblast
 * and a circle.
 */
export default function CatalogMap({
  locale,
  regionCounts,
  selected,
  regionName,
  regionHref,
  zones,
}: {
  locale: Locale;
  /** Per filter-config region id, other facets applied (facetCounts). */
  regionCounts: Record<string, number>;
  selected: string[];
  regionName: (id: string) => string;
  /** Link that makes these region ids the region filter. */
  regionHref: (ids: string[]) => string;
  zones: Zone[];
}) {
  const t = (key: string, vars?: Record<string, unknown>) =>
    translate(locale, key, vars);
  const present = Object.keys(regionCounts).filter((r) => regionCounts[r] > 0);
  const byShape: Record<string, number> = {};
  for (const r of present)
    byShape[shapeOf(r)] = (byShape[shapeOf(r)] ?? 0) + regionCounts[r];
  const max = Math.max(0, ...Object.values(byShape));
  const selectedShapes = new Set(selected.map(shapeOf));
  const rows = present
    .map((id) => ({ id, label: regionName(id), n: regionCounts[id] }))
    .sort((a, b) => b.n - a.n || a.label.localeCompare(b.label));

  return (
    <figure className="m-0 mt-6 border border-brand-line bg-brand-surface p-4 sm:p-6">
      <svg
        role="group"
        aria-label={t('catalogMap.label')}
        viewBox={`0 0 ${KZ_MAP.width} ${KZ_MAP.height}`}
        preserveAspectRatio="xMidYMid meet"
        className="mx-auto block h-auto w-full max-w-4xl"
      >
        {KZ_REGION_SHAPES.map((s) => {
          const n = byShape[s.id] ?? 0;
          const share = fillShare(n, max);
          const isSelected = selectedShapes.has(s.id);
          const path = (
            <path
              data-region={s.id}
              data-count={n}
              d={s.d}
              style={
                share
                  ? {
                      fill: `color-mix(in srgb, #C98A5A ${share}%, var(--brand-surface))`,
                    }
                  : undefined
              }
              className={`${share ? '' : 'fill-[var(--brand-bg)]'} stroke-[var(--brand-ink)] [stroke-linejoin:round] ${
                isSelected ? '[stroke-width:2]' : '[stroke-width:0.6]'
              } ${n ? 'transition-opacity hover:opacity-80' : ''}`}
            />
          );
          if (!n) return <g key={s.id}>{path}</g>;
          const ids = regionIdsOfShape(s.id, present);
          const name = ids.map(regionName).join(', ');
          return (
            <a
              key={s.id}
              href={regionHref(ids)}
              aria-label={t('catalogMap.regionCount', {
                region: name,
                count: n,
              })}
              className="cursor-pointer focus:outline-none [&:focus-visible>path]:[stroke-width:2.5]"
            >
              <title>
                {t('catalogMap.regionCount', { region: name, count: n })}
              </title>
              {path}
            </a>
          );
        })}
        <g aria-hidden="true" className="pointer-events-none">
          {zones.map((zone, i) => (
            <path
              key={i}
              data-zone=""
              d={zonePath(zone)}
              className="fill-brand-ink [fill-opacity:0.14] stroke-[var(--brand-ink)] [stroke-width:0.7] [stroke-dasharray:3_2]"
            />
          ))}
        </g>
      </svg>
      <figcaption className="mt-4 text-sm text-brand-muted">
        {t('catalogMap.legend')}
        {zones.length > 0 && ` ${t('catalogMap.legendZones')}`}
        {zones.length > 0 && (
          <span className="mt-1 block text-xs">{t('showcase.mapCredit')}</span>
        )}
      </figcaption>
      {rows.length > 0 && (
        <ul className="mt-4 grid gap-x-6 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map((r) => (
            <li key={r.id}>
              <Link
                href={regionHref([r.id])}
                scroll={false}
                aria-current={
                  selected.length === 1 && selected[0] === r.id
                    ? 'true'
                    : undefined
                }
                className="brand-focus flex min-h-11 items-center justify-between gap-3 border-b border-brand-line text-[15px] aria-[current=true]:font-semibold"
              >
                <span>{r.label}</span>
                <span className="tabular-nums text-brand-muted">{r.n}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </figure>
  );
}
