import Link from 'next/link';
import { redirect, notFound } from 'next/navigation';
import { headers } from 'next/headers';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/services/auth.config';
import Navigation from '@/components/layouts/Navigation';
import Footer from '@/components/layouts/Footer';
import LeadWatermark from '@/components/features/LeadWatermark';
import LeadUnlockForm from '@/components/features/LeadUnlockForm';
import { Lock, MapPin, FileText, ChevronRight } from 'lucide-react';
import { getPublishedLeadByCode } from '@/lib/leads/public-queries';
import { isShowcaseRow } from '@/lib/leads/showcase';
import { readPrivateForEntitled } from '@/lib/leads/private-access';

export const dynamic = 'force-dynamic';

export default async function LeadFullPage({
  params,
}: {
  params: Promise<{ locale: string; code: string }>;
}) {
  const { locale, code } = await params;

  // Unknown/unpublished code → 404 (no existence leak), before any auth work.
  const teaser = await getPublishedLeadByCode(code);
  if (!teaser) notFound();
  // Showcase cards have no gated part; their materials follow a meeting.
  if (isShowcaseRow(teaser)) notFound();

  const session = await getServerSession(authOptions);
  if (!session?.user) {
    redirect(
      `/${locale}/auth/login?callbackUrl=${encodeURIComponent(`/${locale}/leads/${code}/full`)}`
    );
  }
  const userId = (session!.user as any).id as string;

  const h = await headers();
  const ip = (h.get('x-forwarded-for') || '').split(',')[0] || undefined;
  const ua = h.get('user-agent') || undefined;

  const result = await readPrivateForEntitled(userId, code, {
    ip,
    userAgent: ua,
    action: 'VIEW_PRIVATE',
  });

  // No active entitlement → friendly request screen (no private data in tree).
  if (!result) {
    return (
      <>
        <Navigation />
        <main className="min-h-screen bg-brand-bg pt-16 text-brand-ink lg:pt-20">
          <div className="max-w-2xl mx-auto px-4 py-16 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center border border-brand-line bg-brand-surface">
              <Lock aria-hidden className="h-7 w-7 text-brand-ink" />
            </div>
            <h1 className="mt-5 font-serif text-2xl text-brand-ink">
              Доступ ещё не открыт
            </h1>
            <p className="mt-2 text-brand-muted">
              Полные данные по находке{' '}
              <span className="font-mono">{teaser.code}</span> (название, точные
              координаты, первоисточник) передаются после заявки и соглашения.
            </p>
            <div className="mt-8 border border-brand-line bg-brand-surface p-5 text-left">
              <h2 className="mb-3 text-sm font-semibold text-brand-ink">
                Оставить заявку
              </h2>
              <LeadUnlockForm code={teaser.code} locale={locale} />
            </div>
            <Link
              href={`/${locale}/leads/${teaser.code}`}
              className="brand-focus mt-6 inline-flex min-h-11 items-center text-sm text-brand-ink underline underline-offset-4"
            >
              ← Вернуться к тизеру
            </Link>
          </div>
        </main>
        <Footer />
      </>
    );
  }

  const p = result.private;
  const wm = `${session!.user.email ?? userId} · ${result.watermarkToken}`;

  const Row = ({ label, value }: { label: string; value: React.ReactNode }) =>
    value ? (
      <div className="border-b border-brand-hair py-2 last:border-0">
        <dt className="text-[13px] uppercase tracking-wider text-brand-muted">
          {label}
        </dt>
        <dd className="mt-0.5 text-sm font-medium text-brand-ink">{value}</dd>
      </div>
    ) : null;

  return (
    <>
      <Navigation />
      <main className="min-h-screen bg-brand-bg pt-16 text-brand-ink lg:pt-20">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 relative">
          <LeadWatermark label={wm} />
          <div className="relative z-10">
            <nav
              aria-label="Breadcrumb"
              className="mb-6 flex items-center gap-1.5 text-sm text-brand-muted"
            >
              <Link
                href={`/${locale}/leads`}
                className="brand-focus underline-offset-4 hover:text-brand-ink hover:underline"
              >
                Находки
              </Link>
              <ChevronRight className="w-3.5 h-3.5" />
              <Link
                href={`/${locale}/leads/${teaser.code}`}
                className="brand-focus underline-offset-4 hover:text-brand-ink hover:underline"
              >
                {teaser.code}
              </Link>
              <ChevronRight className="w-3.5 h-3.5" />
              <span aria-current="page" className="text-brand-ink">
                Полный пакет
              </span>
            </nav>

            <div className="flex items-center gap-2 mb-1">
              <span className="inline-flex items-center gap-1 border border-brand-line bg-brand-surface px-2 py-0.5 text-[13px] font-medium text-brand-ink">
                <Lock aria-hidden className="h-3 w-3" />
                Полный доступ
              </span>
            </div>
            <h1 className="font-serif text-2xl text-brand-ink lg:text-3xl">
              {p.name || teaser.teaser_title || teaser.code}
            </h1>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-6">
              <section className="border border-brand-line bg-brand-surface p-5">
                <h2 className="mb-3 flex items-center gap-2 text-base font-semibold text-brand-ink">
                  <MapPin aria-hidden className="w-4 h-4" />
                  Привязка
                </h2>
                <dl>
                  <Row label="Название" value={p.name} />
                  <Row label="Варианты названия" value={p.name_variants} />
                  <Row label="Район" value={p.raion} />
                  <Row label="Населённый пункт" value={p.locality} />
                  <Row
                    label="Координаты"
                    value={
                      p.lat != null && p.lon != null
                        ? `${p.lat}, ${p.lon}${p.gps_accuracy_km ? ` (±${p.gps_accuracy_km} км)` : ''}`
                        : null
                    }
                  />
                </dl>
              </section>

              <section className="border border-brand-line bg-brand-surface p-5">
                <h2 className="mb-3 flex items-center gap-2 text-base font-semibold text-brand-ink">
                  <FileText aria-hidden className="w-4 h-4" />
                  Данные и источник
                </h2>
                <dl>
                  <Row label="Грейд (полный)" value={p.grade_full} />
                  <Row label="Держатель / лицензия" value={p.holder} />
                  <Row label="Договор" value={p.contract_id} />
                  <Row label="Первоисточник" value={p.source_books} />
                  <Row label="Методика" value={p.methodology} />
                  <Row label="Как выйти на точку" value={p.extraction_notes} />
                </dl>
              </section>
            </div>

            <p className="mt-6 text-[13px] text-brand-muted">
              Документ помечен водяным знаком ({result.watermarkToken}) и
              привязан к вашему аккаунту. Передача третьим лицам нарушает
              соглашение и отслеживается.
            </p>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
