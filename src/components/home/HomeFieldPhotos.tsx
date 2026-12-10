import Image from 'next/image';
import Link from 'next/link';
import { keepWords } from '@/lib/i18n/keep-words';
import { translate } from '@/lib/i18n/translations';
import { pickText } from '@/lib/leads/showcase';
import type { AssetOffer } from '@/lib/offers/contract';
import type { Locale } from '@/lib/seo/site';

/**
 * Real photographs instead of generated scenes (design audit п.5, step 4):
 * the first two images of each published asset offer, exactly the files and
 * alt text its own page shows, each linked to that page. Offers without
 * images add nothing; with no images at all the section is not rendered, so
 * it never leaves an empty band.
 */
export default function HomeFieldPhotos({
  offers,
  locale,
}: {
  offers: AssetOffer[];
  locale: Locale;
}) {
  const t = (key: string) => translate(locale, key);
  const photos = offers
    .flatMap((offer) =>
      offer.images.slice(0, 2).map((img) => ({ img, code: offer.code }))
    )
    .slice(0, 4);
  if (photos.length === 0) return null;
  return (
    <section
      className="holding-section"
      aria-labelledby="home-field-photos"
      data-section="field-photos"
    >
      <div className="brand-container">
        <h2 id="home-field-photos" className="holding-title">
          {keepWords(t('homeV2.fieldPhotosTitle'), locale)}
        </h2>
        <ul className="mt-10 grid grid-cols-2 gap-4 lg:mt-14 lg:grid-cols-4 lg:gap-6">
          {photos.map(({ img, code }) => {
            const alt = pickText(img.alt, locale);
            return (
              <li key={img.url}>
                <Link
                  href={`/${locale}/offers/${code}`}
                  prefetch={false}
                  className="brand-focus group block"
                >
                  <Image
                    src={img.url}
                    width={img.width}
                    height={img.height}
                    alt={alt.text}
                    unoptimized
                    loading="lazy"
                    className="block aspect-[4/3] h-auto w-full border border-brand-line object-cover"
                  />
                  <span className="mt-2 block text-sm leading-snug">
                    <span className="font-semibold">{code}</span>
                    <span lang={alt.lang} className="text-brand-muted">
                      {' · '}
                      {alt.text}
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
        <p className="mt-4 text-sm text-brand-muted">
          {t('homeV2.fieldPhotosCredit')}
        </p>
      </div>
    </section>
  );
}
