'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import Navigation from '@/components/layouts/Navigation';
import { useTranslation } from '@/hooks/useTranslation';
import { Loader2, KeyRound, Inbox, ArrowRight } from 'lucide-react';

interface EntRow {
  id: string;
  status: string;
  watermark_token: string;
  created_at: string;
  leads?: {
    code: string;
    teaser_title: string | null;
    region: string | null;
  } | null;
}
interface ReqRow {
  id: string;
  status: string;
  message: string | null;
  contact_phone: string | null;
  created_at: string;
  leads?: {
    code: string;
    teaser_title: string | null;
    region: string | null;
  } | null;
}

export default function MyLeadsPage() {
  const { locale } = useTranslation();
  const router = useRouter();
  const { status: authStatus } = useSession();
  const [tab, setTab] = useState<'leads' | 'requests'>('leads');
  const [ents, setEnts] = useState<EntRow[]>([]);
  const [reqs, setReqs] = useState<ReqRow[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [a, b] = await Promise.all([
        fetch('/api/my-leads').then((r) => r.json()),
        fetch('/api/my-lead-requests').then((r) => r.json()),
      ]);
      setEnts(a?.success ? a.data || [] : []);
      setReqs(b?.success ? b.data || [] : []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (authStatus === 'unauthenticated') {
      router.push(`/${locale}/auth/login`);
      return;
    }
    if (authStatus === 'authenticated') load();
  }, [authStatus, load, locale, router]);

  return (
    <>
      <Navigation />
      <main className="min-h-screen bg-brand-surface pt-16 lg:pt-20">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <h1 className="text-2xl font-bold text-brand-ink mb-6">
            Мои находки
          </h1>

          <div className="flex gap-2 mb-6">
            <button
              onClick={() => setTab('leads')}
              className={`inline-flex items-center gap-2 px-4 py-2 text-sm rounded-lg ${tab === 'leads' ? 'bg-brand-pill text-brand-pill-ink' : 'border border-brand-hair text-brand-muted'}`}
            >
              <KeyRound className="w-4 h-4" /> Открытые находки
            </button>
            <button
              onClick={() => setTab('requests')}
              className={`inline-flex items-center gap-2 px-4 py-2 text-sm rounded-lg ${tab === 'requests' ? 'bg-brand-pill text-brand-pill-ink' : 'border border-brand-hair text-brand-muted'}`}
            >
              <Inbox className="w-4 h-4" /> Мои заявки
            </button>
          </div>

          {loading ? (
            <div className="py-24 text-center">
              <Loader2 className="w-8 h-8 mx-auto animate-spin text-brand-line" />
            </div>
          ) : tab === 'leads' ? (
            ents.length === 0 ? (
              <Empty text="У вас пока нет открытых находок" locale={locale} />
            ) : (
              <div className="space-y-3">
                {ents.map((e) => (
                  <div
                    key={e.id}
                    className="rounded-xl border border-brand-hair p-4 flex items-center justify-between"
                  >
                    <div>
                      <div className="font-mono text-sm text-brand-ink">
                        {e.leads?.code}
                      </div>
                      <div className="text-sm text-brand-muted">
                        {e.leads?.teaser_title} · {e.leads?.region}
                      </div>
                    </div>
                    <Link
                      href={`/${locale}/leads/${e.leads?.code}/full`}
                      className="inline-flex items-center gap-1 px-4 py-2 text-sm font-medium rounded-lg bg-brand-pill text-brand-pill-ink hover:opacity-90"
                    >
                      Открыть пакет <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                ))}
              </div>
            )
          ) : reqs.length === 0 ? (
            <Empty text="Вы ещё не оставляли заявок" locale={locale} />
          ) : (
            <div className="space-y-3">
              {reqs.map((r) => (
                <div
                  key={r.id}
                  className="rounded-xl border border-brand-hair p-4 flex items-center justify-between"
                >
                  <div>
                    <div className="font-mono text-sm text-brand-ink">
                      {r.leads?.code}
                    </div>
                    <div className="text-sm text-brand-muted">
                      {r.leads?.teaser_title}
                    </div>
                  </div>
                  <span className="inline-flex px-2 py-1 rounded text-xs bg-brand-hair">
                    {r.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </>
  );
}

function Empty({ text, locale }: { text: string; locale: string }) {
  return (
    <div className="py-20 text-center border border-dashed border-brand-hair rounded-xl">
      <p className="text-brand-muted">{text}</p>
      <Link
        href={`/${locale}/leads`}
        className="inline-block mt-3 text-sm text-brand-accent hover:underline"
      >
        Смотреть каталог находок →
      </Link>
    </div>
  );
}
