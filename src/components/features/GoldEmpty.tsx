import Link from 'next/link';
import { goldUi } from '@/lib/gold/ui';
import { MINERAL_HUBS, hubMineralName } from '@/lib/leads/minerals';
import { listPublishedLeads } from '@/lib/leads/public-queries';
import { toLocale } from '@/lib/seo/site';

/** Members' gold page without cards: the way on to the open catalogue. */
export default async function GoldEmpty({ locale }: { locale: string }) {
  const t = goldUi(locale);
  // The Kazakh frame of this page is still Russian (see gold/ui), so are the names.
  const words = locale === 'kz' ? 'ru' : toLocale(locale);
  // Same list and same count as on the metal page itself; a metal without areas is not offered.
  const hubs = await Promise.all(
    MINERAL_HUBS.map(async ({ slug }) => ({
      slug,
      total: (await listPublishedLeads({ mineral: slug, limit: 1 })).total,
    }))
  );
  const gold = hubs.find((h) => h.slug === 'gold' && h.total > 0);
  const others = hubs.filter((h) => h.slug !== 'gold' && h.total > 0);
  const href = (slug: string) => `/${locale}/minerals/${slug}`;

  return (
    <div className="mt-6 text-brand-ink">
      <p>{t.empty}</p>
      {gold && (
        <Link
          href={href('gold')}
          className="brand-button mt-6 inline-flex max-sm:w-full"
        >
          {t.goldAreas} ({gold.total})
        </Link>
      )}
      {others.length > 0 && (
        <nav aria-label={t.otherMetals} className="mt-8">
          <h2 className="text-sm text-brand-muted">{t.otherMetals}</h2>
          <ul className="mt-1 flex flex-wrap gap-x-6 gap-y-1">
            {others.map((h) => (
              <li key={h.slug}>
                <Link
                  href={href(h.slug)}
                  className="brand-focus inline-flex min-h-11 items-center underline underline-offset-4"
                >
                  {hubMineralName(h.slug, words)} ({h.total})
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </div>
  );
}
