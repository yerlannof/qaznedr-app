import Link from 'next/link';
import { translate } from '@/lib/i18n/translations';
import type { CatalogItem } from '@/lib/catalog/types';
import { formatArea, formatDate } from '@/lib/prospecting/present';
import type { Locale } from '@/lib/seo/site';

/**
 * «Таблица» view of the catalogue (С1): one row per object, only the facet
 * fields every source already publishes (code, kind, commodity, oblast,
 * stage, area, right valid until). No names, holders or coordinates — the
 * code leads to the object page with its own approved wording.
 */
export default function CatalogTable({
  items,
  locale,
  mineralName,
  regionName,
}: {
  items: CatalogItem[];
  locale: Locale;
  mineralName: (symbol: string) => string;
  regionName: (id: string) => string;
}) {
  const t = (key: string, vars?: Record<string, unknown>) =>
    translate(locale, key, vars);
  const withArea = items.some((i) => i.areaHa != null);
  const withValid = items.some((i) => i.validUntil);
  const th = 'px-3 py-2 text-left font-semibold';
  const td = 'px-3 py-2 align-top';
  return (
    <div className="mt-6 overflow-x-auto border border-brand-line">
      <table className="w-full min-w-[40rem] border-collapse text-[15px]">
        <caption className="sr-only">
          {t('catalog.shown', { count: items.length })}
        </caption>
        <thead className="border-b border-brand-line bg-brand-surface text-sm">
          <tr>
            <th scope="col" className={th}>
              {t('catalogTable.code')}
            </th>
            <th scope="col" className={th}>
              {t('catalog.kindLabel')}
            </th>
            <th scope="col" className={th}>
              {t('catalog.commoditiesLabel')}
            </th>
            <th scope="col" className={th}>
              {t('catalog.regionsLabel')}
            </th>
            <th scope="col" className={th}>
              {t('catalog.stagesLabel')}
            </th>
            {withArea && (
              <th scope="col" className={`${th} text-right`}>
                {t('catalogTable.areaHa')}
              </th>
            )}
            {withValid && (
              <th scope="col" className={th}>
                {t('catalogTable.validUntil')}
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr
              key={item.code}
              className="border-b border-brand-line last:border-b-0"
            >
              <th scope="row" className={`${td} text-left font-normal`}>
                <Link
                  href={`/${locale}${item.path}`}
                  prefetch={false}
                  className="brand-focus inline-flex min-h-11 items-center whitespace-nowrap font-mono underline underline-offset-4"
                >
                  {item.code}
                </Link>
              </th>
              <td className={td}>{t(`catalog.kinds.${item.kind}`)}</td>
              <td className={td}>
                {item.commodities.map(mineralName).join(', ')}
              </td>
              <td className={td}>
                {item.region ? regionName(item.region) : '—'}
              </td>
              <td className={td}>{t(`catalog.stages.${item.stage}`)}</td>
              {withArea && (
                <td className={`${td} text-right tabular-nums`}>
                  {item.areaHa != null ? formatArea(item.areaHa, locale) : '—'}
                </td>
              )}
              {withValid && (
                <td className={`${td} tabular-nums`}>
                  {item.validUntil ? formatDate(item.validUntil, locale) : '—'}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
