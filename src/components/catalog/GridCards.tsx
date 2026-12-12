import Image from 'next/image';
import CatalogGridCard from './CatalogGridCard';
import PlotOutline from '@/components/prospecting/PlotOutline';
import ZoneMap from '@/components/showcase/ZoneMap';
import { verifiedOn } from '@/lib/catalog/verified';
import { regionLabel } from '@/lib/data/filter-config';
import { SPECIMENS, specimenFor } from '@/lib/brand/photos';
import { coverFor, metalIcon } from '@/lib/brand/art';
import { translate } from '@/lib/i18n/translations';
import {
  commodityLabel,
  formatRightsDate,
  pickList,
  pickText,
  splitHeadline,
  type Showcase,
} from '@/lib/leads/showcase';
import { showcaseRegionId } from '@/lib/leads/showcase-regions';
import { formatPrice, type AssetOffer } from '@/lib/offers/contract';
import type { Plot } from '@/lib/prospecting/plots';
import {
  formatArea,
  formatDate,
  placeLine,
  plotPath,
} from '@/lib/prospecting/present';
import type { Locale } from '@/lib/seo/site';

// Source data → CatalogGridCard. Cards only pick and split the approved text
// of each source; nothing is recomposed (showcase contract, copy red lines).

type Common = { locale: Locale; headingLevel?: 'h2' | 'h3' };

const tr = (locale: Locale) => (key: string, p?: Record<string, unknown>) =>
  translate(locale, key, p);

export function ProspectingGridCard({
  plot,
  locale,
  headingLevel,
}: Common & { plot: Plot }) {
  const t = tr(locale);
  const ha = t('prospecting.ha');
  return (
    <CatalogGridCard
      locale={locale}
      headingLevel={headingLevel}
      code={plot.code}
      href={`/${locale}${plotPath(plot.code)}`}
      media={<PlotOutline plot={plot} locale={locale} fill />}
      verifiedOn={verifiedOn(plot.code)}
      statusLabel={
        plot.status === 'matched' ? t('catalogGrid.partnerFound') : undefined
      }
      kindLabel={`${t('prospecting.kind')} · ${t(
        plot.status === 'open'
          ? 'prospecting.statusOpen'
          : 'prospecting.statusMatched'
      )}`}
      title={t('prospecting.cardTitle', {
        area: formatArea(plot.area_ha, locale),
      })}
      where={placeLine(plot, locale)}
      commodity={{ label: t('prospecting.mineral'), gold: true }}
      figures={[
        {
          label: t('prospecting.cardArea'),
          value: `${formatArea(plot.area_ha, locale)} ${ha}`,
        },
        {
          label: t('prospecting.cardValidUntil'),
          value: formatDate(plot.valid_until, locale),
        },
      ]}
      footLeft={
        plot.published_at
          ? t('catalogGrid.published', {
              date: formatDate(plot.published_at, locale),
            })
          : ''
      }
      footRight={t('catalogGrid.shareByContract')}
    />
  );
}

export function OfferGridCard({
  offer,
  locale,
  headingLevel,
}: Common & { offer: AssetOffer }) {
  const t = tr(locale);
  const pick = (v: Parameters<typeof pickText>[0]) => pickText(v, locale);
  const title = pick(offer.title);
  const badge = pick(offer.badge);
  const summary = pick(offer.summary_line);
  const cover = offer.video
    ? offer.video.poster
    : (offer.images[0]?.url ?? null);
  return (
    <CatalogGridCard
      locale={locale}
      headingLevel={headingLevel}
      code={offer.code}
      href={`/${locale}/offers/${offer.code}`}
      media={
        cover ? (
          <Image
            src={cover}
            alt=""
            fill
            sizes="(min-width: 1024px) 300px, (min-width: 640px) 50vw, 100vw"
            className="object-cover"
          />
        ) : (
          // No seller photo: the region outline, not an illustration that
          // could pass for the area (QN-A03, 11.12: an empty band instead).
          <ZoneMap
            zones={[]}
            highlight={offer.region}
            view="region"
            label={t('catalogGrid.regionMapLabel', {
              oblast: regionLabel(offer.region, locale),
            })}
            className="h-full w-full"
          />
        )
      }
      verifiedOn={verifiedOn(offer.code)}
      kindLabel={badge.text}
      title={title.text}
      titleLang={title.lang}
      where={summary.text}
      whereLang={summary.lang}
      commodity={{
        label: commodityLabel(offer.commodity, locale),
        gold: offer.commodity.includes('Au'),
      }}
      figures={offer.key_figures.slice(0, 2).map((fig) => {
        const value = pick(fig.value);
        const label = pick(fig.label);
        return { value: value.text, label: label.text, lang: label.lang };
      })}
      footLeft={t('catalogGrid.published', {
        date: formatDate(offer.published_at, locale),
      })}
      footRight={
        offer.price
          ? t('offer.price', { price: formatPrice(offer.price, locale) })
          : t('catalogGrid.priceOnRequest')
      }
    />
  );
}

export function ShowcaseGridCard({
  card,
  locale,
  headingLevel,
  photo = false,
  sharedRegions = false,
}: Common & {
  card: Showcase;
  /** Home page: a labelled specimen illustration instead of the zone map. */
  photo?: boolean;
  /** The page renders <KzRegionsSprite> once; the map uses it. */
  sharedRegions?: boolean;
}) {
  const t = tr(locale);
  const oblast = pickText(card.oblast, locale);
  const headline = pickText(card.headline, locale);
  const parts = splitHeadline(headline.text);
  // The number travels with its type (figure label) and one line of geology:
  // the fact the geobase chose (featured), else the card's first fact, cut to
  // two lines. Every fact stays on the card page (Ерлан 18.11: too much text).
  const facts = pickList(card.facts, locale);
  const caveats = card.featured
    ? [pickText(card.featured.fact, locale)]
    : facts.items.slice(0, 1).map((text) => ({ text, lang: facts.lang }));
  const label = commodityLabel(card.commodity, locale, card.commodity_ru);
  // «Глубина» (ЗАДАЧИ 12.12): every showcase card wears its metal's cube
  // (BRAND site set, 18 metals); without one the zone map stays the picture.
  const cover = coverFor(card.commodity);
  return (
    <CatalogGridCard
      locale={locale}
      headingLevel={headingLevel}
      code={card.card_id}
      href={`/${locale}/leads/${card.card_id}`}
      mediaRatio={cover ? 'cube' : 'wide'}
      media={
        cover ? (
          <>
            <Image
              src={cover}
              alt=""
              fill
              sizes="(min-width: 1280px) 400px, (min-width: 640px) 50vw, 100vw"
              className="object-cover"
            />
            <span aria-hidden className="qn-cover-frame" />
            <span
              className={photo ? 'photo-chip' : 'photo-chip photo-chip-end'}
            >
              {t('homeV2.illustration')}
            </span>
            {!photo && (
              // The cover shows the metal, never the place: the place stays
              // the approximate zone on the oblast outline, inset.
              <span className="qn-card-map">
                <ZoneMap
                  zones={[card.zone]}
                  highlight={showcaseRegionId(card.oblast.ru)}
                  view="region"
                  regions={sharedRegions ? 'shared' : 'inline'}
                  label={t('showcase.cardMapLabel', { oblast: oblast.text })}
                  className="h-full w-full"
                />
              </span>
            )}
          </>
        ) : (
          <ZoneMap
            zones={[card.zone]}
            highlight={showcaseRegionId(card.oblast.ru)}
            view="region"
            regions={sharedRegions ? 'shared' : 'inline'}
            label={t('showcase.cardMapLabel', { oblast: oblast.text })}
            className="h-full w-full"
          />
        )
      }
      verifiedOn={verifiedOn(card.card_id)}
      kindLabel={t('catalog.kinds.find')}
      title={`${label} — ${oblast.text}`}
      where={t('catalogGrid.zoneApprox')}
      commodity={{
        label,
        gold: card.commodity.includes('Au'),
        icon: metalIcon(card.commodity),
      }}
      figures={[
        parts.type
          ? { label: parts.type, value: parts.value, lang: headline.lang }
          : { label: '', value: headline.text, lang: headline.lang },
      ]}
      notes={[
        ...caveats.map((c) => ({
          text: c.text,
          lang: c.lang,
          lines: 2 as const,
        })),
        ...(card.rights.status
          ? [
              {
                text: t('showcase.rightsChecked', {
                  date: formatRightsDate(card.rights.checked_at, locale),
                }),
              },
            ]
          : []),
      ]}
      footLeft={`${t('showcase.more')} →`}
      footRight={t('catalogGrid.afterNda')}
    />
  );
}
