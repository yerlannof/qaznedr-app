import type { Metadata } from 'next';
import Link from 'next/link';
import Navigation from '@/components/layouts/Navigation';
import Footer from '@/components/layouts/Footer';
import { buildTranslatedPageMetadata } from '@/lib/seo/metadata';
import { termsFor } from '@/lib/content/terms';
import { HREFLANG, LOCALES, localeUrl, toLocale } from '@/lib/seo/site';
import { breadcrumbJsonLd } from '@/lib/seo/article-jsonld';
import { translate } from '@/lib/i18n/translations';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  return buildTranslatedPageMetadata(locale, '/legal/terms', 'terms');
}

// No cookies, query or database: prerender per locale (static HTML).
export function generateStaticParams() {
  return LOCALES.map((locale) => ({ locale }));
}

export default async function TermsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const locale = toLocale((await params).locale);
  const terms = termsFor(locale);
  // С4: the only indexed page without structured data had none at all.
  const breadcrumb = breadcrumbJsonLd([
    { name: translate(locale, 'navigation.home'), url: localeUrl(locale) },
    { name: terms.heading, url: localeUrl(locale, '/legal/terms') },
  ]);

  return (
    <>
      <Navigation />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(breadcrumb).replace(/</g, '\\u003c'),
        }}
      />
      <div className="min-h-screen bg-brand-bg text-brand-ink pt-20 lg:pt-24">
        <section
          lang={HREFLANG[locale]}
          className="brand-container max-w-[760px] pt-12 pb-16 lg:pt-16 lg:pb-24"
        >
          <div className="inline-flex items-center gap-2 mb-5">
            <span className="w-1.5 h-1.5 rounded-full bg-brand-accent" />
            <span className="text-xs font-semibold uppercase text-brand-muted">
              {terms.eyebrow}
            </span>
          </div>
          <h1 className="font-serif font-light text-4xl lg:text-5xl tracking-tight text-brand-ink leading-[1.05]">
            {terms.heading}
          </h1>
          <p className="mt-4 text-sm text-brand-muted">{terms.updated}</p>

          <div className="mt-12 space-y-12">
            {terms.sections.map(({ heading, body }) => (
              <section key={heading}>
                <h2 className="font-serif text-2xl lg:text-3xl text-brand-ink tracking-tight mb-4">
                  {heading}
                </h2>
                <div className="space-y-4">
                  {body.map((p, i) => (
                    <p
                      key={i}
                      className="text-base text-brand-muted leading-relaxed"
                    >
                      {p}
                    </p>
                  ))}
                </div>
              </section>
            ))}
            <section>
              <h2 className="font-serif text-2xl lg:text-3xl text-brand-ink tracking-tight mb-4">
                {terms.contactHeading}
              </h2>
              <p className="text-base text-brand-muted leading-relaxed">
                {terms.contactBeforeLink}
                <Link
                  href={`/${locale}/contact`}
                  className="brand-focus text-brand-ink underline underline-offset-4 decoration-brand-line hover:text-brand-muted"
                >
                  {terms.contactLink}
                </Link>
                {terms.contactAfterLink}
              </p>
            </section>
          </div>
        </section>
      </div>
      <Footer />
    </>
  );
}
