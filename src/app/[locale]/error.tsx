'use client';

import Link from 'next/link';
import Navigation from '@/components/layouts/Navigation';
import Footer from '@/components/layouts/Footer';
import { useTranslation } from '@/hooks/useTranslation';
import { getContactConfig, whatsappLink } from '@/lib/config/contacts';

/**
 * A page that could not be rendered, in practice a database outage
 * (21.12.2026: a published listing said "withdrawn", a company answered 404).
 * The response stays a 500, so search engines come back; people read what
 * happened and how to reach us.
 */
export default function ErrorPage({ reset }: { reset: () => void }) {
  const { t, locale } = useTranslation();
  const { whatsappNumber } = getContactConfig();
  return (
    <div className="flex min-h-screen flex-col bg-brand-bg text-brand-ink">
      <Navigation />
      <div className="flex-1 pt-20 lg:pt-24">
        <div className="brand-container py-16">
          <h1 className="holding-title">{t('errors.unavailableTitle')}</h1>
          <p role="status" className="mt-5 max-w-xl text-brand-muted">
            {t('errors.unavailableText')}
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            {whatsappNumber && (
              <a
                href={whatsappLink(
                  whatsappNumber,
                  t('contact.whatsappTextGeneral')
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="brand-button brand-focus"
              >
                {t('errors.unavailableWhatsapp')}
              </a>
            )}
            <Link
              href={`/${locale}/contact`}
              className="brand-button-secondary brand-focus"
            >
              {t('notFound.contact')}
            </Link>
            <button
              type="button"
              onClick={reset}
              className="brand-button-secondary brand-focus"
            >
              {t('errors.tryAgain')}
            </button>
          </div>
        </div>
      </div>
      <Footer />
    </div>
  );
}
