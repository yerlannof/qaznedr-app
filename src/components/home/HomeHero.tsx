'use client';

import type { ReactNode } from 'react';
import { HERO_ART, HERO_MOTION } from '@/lib/brand/art';
import HeroMotion from '@/components/home/HeroMotion';
import { keepWords } from '@/lib/i18n/keep-words';
import Link from 'next/link';
import { ArrowUpRight, MessageCircle } from 'lucide-react';
import { safeTrack } from '@/lib/analytics/events';
import { translate } from '@/lib/i18n/client';
import { getContactConfig, primaryContactCta } from '@/lib/config/contacts';
import { REGISTRY_ORE_OBJECTS } from '@/lib/portal/registry-count';

/**
 * Home hero, «Глубина» (ЗАДАЧИ 12.12, Ерлан: «нет тех новых дизайнов»): the
 * kit scene — a relief block cut open, its mint depth line leaving the cut —
 * fills the right of the first screen (16:9 on desk, 9:16 on phone, block in
 * the top part), the headline sits in the deep space on the left and the
 * depth line under it continues the one on the cut. The aerial loop is gone:
 * the signature motion is the depth line drawing itself once (reduced motion:
 * still). The scene is a generated illustration and carries that label. The
 * one real featured card (HeroSpecimen) no longer covers the block: it rests
 * on the lower edge of the hero, beside the live figures.
 */
export default function HomeHero({
  locale,
  stats,
  specimen,
}: {
  locale: string;
  stats: { total: number; regions: number } | null;
  specimen?: ReactNode;
}) {
  const t = (key: string) => translate(locale, key);
  const cta = primaryContactCta(locale, getContactConfig());
  const label = t('portal.ctaContact');
  // Chrome may fall back from kk to en while Node supports kk. Deterministic
  // grouping prevents a server/client text mismatch without hiding the error.
  const number = (value: number) =>
    String(value).replace(
      /\B(?=(\d{3})+(?!\d))/g,
      locale === 'ru' || locale === 'kz' ? ' ' : ','
    );
  const figures = [
    { label: t('portal.statsRegistryLabel'), value: REGISTRY_ORE_OBJECTS },
    ...(stats && stats.total > 0
      ? [
          { label: t('portal.statsLeadsLabel'), value: stats.total },
          { label: t('portal.statsRegionsLabel'), value: stats.regions },
        ]
      : []),
  ];
  return (
    <>
      <section
        className="home-hero"
        data-theme="dark"
        aria-labelledby="home-hero-title"
      >
        <picture className="home-hero-media" aria-hidden="true">
          <source media="(max-width: 767px)" srcSet={HERO_ART.tall} />
          {/* eslint-disable-next-line @next/next/no-img-element -- art direction needs <picture> */}
          <img
            src={HERO_ART.wide}
            alt=""
            fetchPriority="high"
            decoding="async"
            className="home-hero-scene"
          />
        </picture>
        <HeroMotion motion={HERO_MOTION} />
        <div className="home-hero-scrim" aria-hidden="true" />
        <div className="brand-container home-hero-body">
          <div className="home-hero-grid">
            <div className="max-w-[820px]">
              <p className="holding-eyebrow home-hero-eyebrow">
                {t('portal.eyebrow')}
              </p>
              <h1
                id="home-hero-title"
                className="font-serif mt-5 text-[44px] sm:text-[60px] lg:text-[88px] leading-[1.0] tracking-[-0.03em]"
              >
                {keepWords(
                  [
                    t('portal.headlineLine1'),
                    t('portal.headlineEmphasis'),
                    t('portal.headlineLine2'),
                  ].join(locale === 'zh' ? '' : ' '),
                  locale
                )}
              </h1>
              {/* v2 signature 01: the one mint depth line, between H1 and lead */}
              <hr
                aria-hidden="true"
                className="qn-depth qn-depth-draw mt-7 w-full max-w-[420px]"
              />
              <p className="mt-6 max-w-[46ch] text-base lg:text-[19px] leading-relaxed text-brand-chalk/85">
                {t('footer.company.description')}
              </p>
              <div
                data-inline-contact=""
                className="mt-8 flex flex-col sm:flex-row flex-wrap gap-3"
              >
                <Link href={`/${locale}/leads`} className="brand-button">
                  {t('portal.ctaLeads')}
                  <ArrowUpRight aria-hidden className="w-5 h-5 shrink-0" />
                </Link>
                {cta.kind === 'whatsapp' ? (
                  <a
                    href={cta.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="brand-button-secondary home-hero-ghost"
                    onClick={() =>
                      safeTrack('click_whatsapp', {
                        locale,
                        lead: '',
                        place: 'hero',
                      })
                    }
                  >
                    <MessageCircle aria-hidden className="w-5 h-5 shrink-0" />
                    {label}
                  </a>
                ) : (
                  <Link
                    href={cta.href}
                    className="brand-button-secondary home-hero-ghost"
                  >
                    <MessageCircle aria-hidden className="w-5 h-5 shrink-0" />
                    {label}
                  </Link>
                )}
              </div>
            </div>
          </div>
        </div>
        <span className="home-hero-credit">{t('homeV2.illustration')}</span>
      </section>
      {/* Under the hero edge: the live figures on the left, the one real
        featured card on the right, lifted onto the hero so the block stays
        in view. */}
      <div className="home-hero-band">
        <div className="brand-container home-hero-band-grid">
          <dl
            className="home-hero-stats"
            aria-label={t('portal.statsLive')}
            style={{
              gridTemplateColumns: `repeat(${figures.length}, minmax(0, 1fr))`,
            }}
          >
            {figures.map((f) => (
              <div key={f.label} className="flex flex-col-reverse">
                <dt className="mt-1 text-xs sm:text-sm text-brand-muted">
                  {f.label}
                </dt>
                <dd className="font-serif font-light text-[30px] lg:text-[44px] leading-tight tabular-nums">
                  {number(f.value)}
                </dd>
              </div>
            ))}
          </dl>
          {specimen && (
            <div
              className="home-hero-specimen-card text-brand-ink"
              data-theme="dark"
            >
              {specimen}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
