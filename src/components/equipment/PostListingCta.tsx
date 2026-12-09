import { whatsappLink } from '@/lib/config/contacts';
import { translate } from '@/lib/i18n/translations';
import type { Locale } from '@/lib/seo/site';
import PostListingActions from './PostListingActions';

export type PostListingPlace = 'home' | 'services' | 'guide' | 'lead';

/**
 * "Place your equipment or service for free": one band shown outside the
 * equipment catalogue (home, services, guides, object pages), so contractors
 * find the intake without the catalogue (С7б). The WhatsApp button sits next
 * to it for people who would rather send a photo and a few words.
 */
export default function PostListingCta({
  locale,
  place,
  whatsappNumber = null,
}: {
  locale: Locale;
  place: PostListingPlace;
  whatsappNumber?: string | null;
}) {
  // Same switches as /equipment/new: no band that leads to a 404.
  if (
    process.env.EQUIPMENT_MARKETPLACE_ENABLED !== 'true' ||
    process.env.EQUIPMENT_INTAKE_ENABLED !== 'true'
  )
    return null;
  const t = (key: string) => translate(locale, `postListing.${key}`);
  return (
    <section
      aria-labelledby={`post-listing-${place}`}
      className="border-y border-brand-line bg-brand-surface"
      data-post-listing={place}
    >
      <div className="brand-container grid gap-6 py-10 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center lg:py-12">
        <div className="max-w-[640px]">
          <h2
            id={`post-listing-${place}`}
            className="font-serif text-2xl font-light tracking-tight text-brand-ink lg:text-3xl"
          >
            {t('title')}
          </h2>
          <p className="mt-3 leading-relaxed text-brand-muted">{t('text')}</p>
        </div>
        <PostListingActions
          locale={locale}
          place={place}
          button={t('button')}
          whatsapp={t('whatsapp')}
          whatsappHref={
            whatsappNumber
              ? whatsappLink(
                  whatsappNumber,
                  translate(locale, 'equipmentIntake.assistedMessage')
                )
              : null
          }
        />
      </div>
    </section>
  );
}
