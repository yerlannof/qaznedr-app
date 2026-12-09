import Link from 'next/link';
import { LayoutGrid, List, Map as MapIcon, Table2 } from 'lucide-react';
import { translate } from '@/lib/i18n/translations';
import { CATALOG_VIEWS, type CatalogView } from '@/lib/catalog/filter';

const ICONS: Record<CatalogView, typeof List> = {
  grid: LayoutGrid,
  list: List,
  table: Table2,
  map: MapIcon,
};

const LABEL_KEYS: Record<CatalogView, string> = {
  grid: 'catalogGrid.viewGrid',
  list: 'catalogGrid.viewList',
  table: 'catalogGrid.viewTable',
  map: 'catalogGrid.viewMap',
};

/**
 * «Карточки / Список / Таблица / Карта» (approved design 19 + С1): plain
 * links, works without JS; every view keeps the filters in the address.
 */
export default function ViewToggle({
  locale,
  view,
  hrefs,
}: {
  locale: string;
  view: CatalogView;
  /** Only the views given here are offered (the plots page has two). */
  hrefs: Partial<Record<CatalogView, string>>;
}) {
  const t = (key: string) => translate(locale, key);
  const offered = CATALOG_VIEWS.filter((v) => hrefs[v]);
  // Two views fit with words from sm; four only from xl (icons below).
  const wordClass =
    offered.length > 2 ? 'hidden xl:inline' : 'hidden sm:inline';
  return (
    <nav
      aria-label={t('catalogGrid.view')}
      className="inline-flex divide-x divide-brand-line border border-brand-line"
    >
      {offered.map((v) => {
        const Icon = ICONS[v];
        return (
          <Link
            key={v}
            href={hrefs[v]!}
            scroll={false}
            aria-current={view === v ? 'true' : undefined}
            aria-label={t(LABEL_KEYS[v])}
            title={t(LABEL_KEYS[v])}
            className={`brand-focus inline-flex min-h-11 items-center gap-2 px-3 text-sm ${
              view === v ? 'bg-brand-ink text-brand-bg' : 'text-brand-ink'
            }`}
          >
            <Icon aria-hidden className="size-4" />
            <span className={wordClass}>{t(LABEL_KEYS[v])}</span>
          </Link>
        );
      })}
    </nav>
  );
}
