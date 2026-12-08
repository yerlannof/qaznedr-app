import { loadHomeSnapshot } from '@/lib/leads/home';
import { toLocale } from '@/lib/seo/site';
import type { Metadata } from 'next';
import HomePageContent from '@/components/features/HomePageContent';
import { buildTranslatedPageMetadata } from '@/lib/seo/metadata';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  return buildTranslatedPageMetadata(locale, '', 'home', {
    absoluteTitle: true,
  });
}

// Lead counts and the two featured cards follow the showcase within 5 minutes:
// rendered per request (loadHomeSnapshot keeps 1 min in memory), Vercel's CDN
// keeps the page 4 more minutes and never serves it stale (next.config.mjs).
export const dynamic = 'force-dynamic';

export default async function Home({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const locale = toLocale((await params).locale);
  const snapshot = await loadHomeSnapshot();
  return <HomePageContent locale={locale} snapshot={snapshot} />;
}
