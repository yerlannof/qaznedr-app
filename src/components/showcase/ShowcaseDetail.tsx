import Link from 'next/link';
import { ShieldCheck } from 'lucide-react';
import ContactChannels from '@/components/features/ContactChannels';
import InquiryForm from '@/components/features/InquiryForm';
import HeadlineBlock from './HeadlineBlock';
import ScanFigure from './ScanFigure';
import ShowcaseDisclaimer from './ShowcaseDisclaimer';
import ZoneMap from './ZoneMap';
import { translate } from '@/lib/i18n/translations';
import type { ContactConfig } from '@/lib/config/contacts';
import {
  commodityLabel,
  formatRightsDate,
  glueUnits,
  pickList,
  pickText,
  type Showcase,
} from '@/lib/leads/showcase';
import { showcaseRegionId } from '@/lib/leads/showcase-regions';
import { factRows } from '@/lib/leads/showcase-facts';
import type { Locale } from '@/lib/seo/site';

const h2 = 'font-serif text-2xl lg:text-3xl leading-tight';
const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Full showcase card page body (approved review 14 layout). */
export default function ShowcaseDetail({
  showcase: card,
  locale,
  contacts,
  others = [],
}: {
  showcase: Showcase;
  locale: Locale;
  contacts: ContactConfig;
  /** С2: other catalogue finds of the same oblast (catalogue order, self excluded). */
  others?: Showcase[];
}) {
  const t = (key: string, params?: Record<string, unknown>) =>
    translate(locale, key, params);
  const code = card.card_id;
  const oblast = pickText(card.oblast, locale);
  const objectType = card.object_type
    ? pickText(card.object_type, locale)
    : null;
  const headline = pickText(card.headline, locale);
  const facts = pickList(card.facts, locale);
  const rights = card.rights.status
    ? pickText(card.rights.status, locale)
    : null;
  const source = card.source ? pickText(card.source, locale) : null;
  const satellite = card.satellite ? pickList(card.satellite, locale) : null;
  const regionId = showcaseRegionId(card.oblast.ru);
  const regionHref = regionId
    ? `/${locale}/leads?region=${regionId}`
    : `/${locale}/leads`;
  const crumb =
    'brand-focus min-h-11 inline-flex items-center underline underline-offset-4';
  return (
    <div className="brand-container pb-12 lg:pb-20">
      <nav
        aria-label={t('navigation.home')}
        className="flex flex-wrap items-center gap-3 py-6 text-sm text-brand-muted"
      >
        <Link className={crumb} href={`/${locale}`}>
          {t('navigation.home')}
        </Link>
        <span aria-hidden>/</span>
        <Link className={crumb} href={`/${locale}/leads`}>
          {t('leadDetail.breadcrumbLeads')}
        </Link>
        <span aria-hidden>/</span>
        <Link className={crumb} href={regionHref} lang={oblast.lang}>
          {oblast.text}
        </Link>
        <span aria-hidden>/</span>
        <span aria-current="page">{code}</span>
      </nav>
      <p className="text-sm uppercase tracking-wider text-brand-muted">
        {code}
        {objectType && (
          <>
            {' · '}
            <span lang={objectType.lang}>{capitalize(objectType.text)}</span>
          </>
        )}
      </p>
      <h1 className="holding-title mt-3 max-w-4xl">
        {commodityLabel(card.commodity, locale, card.commodity_ru)} —{' '}
        <span lang={oblast.lang}>{oblast.text}</span>
      </h1>
      <hr aria-hidden="true" className="qn-depth mt-6 w-full max-w-[420px]" />
      <div className="mt-8 grid gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0">
          <HeadlineBlock
            text={headline.text}
            lang={headline.lang}
            type={card.headline_type}
            size="lg"
            byproductsOf={headline.lang ?? locale}
          />
          <h2 className={`${h2} mt-10`}>{t('showcase.factsHeading')}</h2>
          <table lang={facts.lang} className="mt-4 w-full border-collapse">
            <tbody>
              {factRows(facts.items).map((row, i) => (
                <tr
                  key={i}
                  data-fact-row
                  className="block border-t border-brand-line align-top sm:table-row"
                >
                  {row.label ? (
                    <>
                      <th
                        scope="row"
                        className="block pt-2.5 text-left text-sm font-normal text-brand-muted sm:table-cell sm:w-56 sm:py-2.5 sm:pr-4 sm:text-base"
                      >
                        {row.label}
                      </th>
                      <td className="block pb-2.5 pt-1 leading-relaxed sm:table-cell sm:pt-2.5">
                        {glueUnits(row.value)}
                      </td>
                    </>
                  ) : (
                    <td
                      colSpan={2}
                      className="block py-2.5 leading-relaxed sm:table-cell"
                    >
                      {glueUnits(row.value)}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-3 border-t border-brand-line pt-3 text-sm text-brand-muted">
            {t('showcase.factsNote')}
          </p>
          {satellite && satellite.items.length > 0 && (
            <ul lang={satellite.lang} className="mt-3">
              {satellite.items.map((line) => (
                <li
                  key={line}
                  className="border-t border-brand-line py-2.5 leading-relaxed"
                >
                  {line}
                </li>
              ))}
            </ul>
          )}
          {card.images.length > 0 && (
            <>
              <h2 className={`${h2} mt-10`}>{t('showcase.scansHeading')}</h2>
              <div className="mt-5 grid gap-6">
                {card.images.map((img) => {
                  const caption = pickText(img.caption, locale);
                  return (
                    <ScanFigure
                      key={img.url}
                      url={img.url}
                      v={img.v}
                      width={img.width}
                      height={img.height}
                      caption={caption.text}
                      captionLang={caption.lang}
                      openLabel={t('showcase.openScan')}
                      docLabel={t('showcase.scanDocLabel')}
                    />
                  );
                })}
              </div>
            </>
          )}
          {source && (
            <p lang={source.lang} className="mt-4 text-sm text-brand-muted">
              {source.text}
            </p>
          )}
          <h2 className={`${h2} mt-10`}>{t('leadDetail.locationHeading')}</h2>
          <figure className="m-0 mt-5">
            <ZoneMap
              zones={[card.zone]}
              highlight={showcaseRegionId(card.oblast.ru)}
              view="region"
              label={t('showcase.cardMapLabel', { oblast: oblast.text })}
              className="border border-brand-line bg-brand-bg"
            />
            <figcaption className="mt-2 text-sm text-brand-muted">
              {t('showcase.detailMapCaption')}{' '}
              {t('showcase.zoneRadius', {
                km: Math.max(1, Math.round(card.zone.radius_km)),
              })}
              <span className="mt-1 block text-xs">
                {t('showcase.mapCredit')}
              </span>
            </figcaption>
          </figure>
          {others.length > 0 && (
            <section data-region-others className="mt-10">
              <h2 className={h2}>{t('showcase.othersHeading')}</h2>
              <ul className="mt-4">
                {others.map((other) => {
                  const kind = other.object_type
                    ? pickText(other.object_type, locale)
                    : null;
                  const line = pickText(other.headline, locale);
                  return (
                    <li
                      key={other.card_id}
                      className="border-t border-brand-line py-3"
                    >
                      <Link
                        className="brand-focus font-mono underline underline-offset-4"
                        href={`/${locale}/leads/${other.card_id}`}
                      >
                        {other.card_id}
                      </Link>{' '}
                      ·{' '}
                      {commodityLabel(
                        other.commodity,
                        locale,
                        other.commodity_ru
                      )}
                      {kind && (
                        <>
                          {' · '}
                          <span lang={kind.lang}>{kind.text}</span>
                        </>
                      )}
                      <span
                        lang={line.lang}
                        className="mt-1 block text-sm text-brand-muted"
                      >
                        {line.text}
                      </span>
                    </li>
                  );
                })}
              </ul>
              <Link
                className="brand-focus mt-4 inline-flex min-h-11 items-center underline underline-offset-4"
                href={regionHref}
              >
                {t('showcase.othersAll')}
              </Link>
            </section>
          )}
        </div>
        <aside className="space-y-4">
          {rights && (
            <section className="border border-brand-line bg-brand-surface p-5">
              <h2 className="font-semibold">{t('showcase.rightsHeading')}</h2>
              <div className="mt-3 flex gap-2 text-sm">
                <ShieldCheck aria-hidden className="mt-0.5 size-4 shrink-0" />
                <div>
                  <p lang={rights.lang}>{rights.text}</p>
                  <p className="mt-1 text-brand-muted">
                    {t('showcase.rightsChecked', {
                      date: formatRightsDate(card.rights.checked_at, locale),
                    })}
                  </p>
                </div>
              </div>
            </section>
          )}
          <section
            id="contact"
            className="scroll-mt-24 border border-brand-line bg-brand-surface p-5"
          >
            <h2 className="font-semibold">{t('showcase.contactHeading')}</h2>
            <p className="mt-2 mb-4 text-sm text-brand-muted">
              {t('showcase.contactNote')}
              {locale === 'zh' ? '' : ' '}
              <span data-reply-time className="text-brand-ink">
                {t('contact.replyTime')}
              </span>
            </p>
            <ContactChannels
              config={contacts}
              locale={locale}
              leadCode={code}
            />
            {/* С3: one form — information or NDA, who you are, consent. */}
            <h3 className="mt-6 mb-3 text-sm font-semibold">
              {t('contact.orForm')}
            </h3>
            <InquiryForm locale={locale} leadCode={code} narrow />
          </section>
        </aside>
      </div>
      <ShowcaseDisclaimer locale={locale} cards={[card]} />
    </div>
  );
}
