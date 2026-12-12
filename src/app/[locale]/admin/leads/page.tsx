'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import Navigation from '@/components/layouts/Navigation';
import { useTranslation } from '@/hooks/useTranslation';
import { Shield, Loader2, Eye, EyeOff, Archive, Inbox } from 'lucide-react';

type Tab = 'ALL' | 'DRAFT' | 'PUBLISHED' | 'MEMBERS' | 'SOLD' | 'ARCHIVED';

interface LeadRow {
  id: string;
  code: string;
  teaser_title: string | null;
  region: string | null;
  tier: string;
  exclusivity: string;
  license_status: string | null;
  status: string;
  price_display: string | null;
  sold_count: number;
}

const TABS: Array<{ key: Tab; label: string }> = [
  { key: 'ALL', label: 'Все' },
  { key: 'DRAFT', label: 'Черновики' },
  { key: 'PUBLISHED', label: 'Опубликованные' },
  { key: 'MEMBERS', label: 'Золото (для вошедших)' },
  { key: 'SOLD', label: 'Проданные' },
  { key: 'ARCHIVED', label: 'В архиве' },
];

export default function AdminLeadsPage() {
  const { locale } = useTranslation();
  const [tab, setTab] = useState<Tab>('ALL');
  const [rows, setRows] = useState<LeadRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async (status: Tab) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/leads?status=${status}`);
      if (res.status === 401 || res.status === 403) {
        setForbidden(true);
        return;
      }
      const json = await res.json();
      setRows(json.success ? json.data || [] : []);
    } catch {
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load(tab);
  }, [tab, load]);

  const setStatus = async (id: string, status: string) => {
    setBusy(id);
    try {
      await fetch(`/api/admin/leads/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      await load(tab);
    } finally {
      setBusy(null);
    }
  };

  if (forbidden) {
    return (
      <>
        <Navigation />
        <main className="min-h-screen flex items-center justify-center bg-brand-surface pt-16">
          <div className="text-center">
            <Shield className="w-10 h-10 mx-auto text-brand-line" />
            <p className="mt-3 text-brand-muted">
              Доступ только для администраторов
            </p>
          </div>
        </main>
      </>
    );
  }

  return (
    <>
      <Navigation />
      <main className="min-h-screen bg-brand-surface pt-16 lg:pt-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="flex items-center justify-between mb-6">
            <h1 className="text-2xl font-bold flex items-center gap-2 text-brand-ink">
              <Shield className="w-6 h-6" /> Управление находками
            </h1>
            <Link
              href={`/${locale}/admin/lead-requests`}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg border border-brand-hair hover:bg-brand-bg"
            >
              <Inbox className="w-4 h-4" /> Заявки на доступ
            </Link>
          </div>

          <div className="flex flex-wrap gap-2 mb-6">
            {TABS.map((t) => (
              <button
                key={t.key}
                onClick={() => setTab(t.key)}
                className={`px-3 py-1.5 text-sm rounded-lg transition-colors ${
                  tab === t.key
                    ? 'bg-brand-pill text-brand-pill-ink'
                    : 'text-brand-muted border border-brand-hair hover:bg-brand-bg'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="py-24 text-center">
              <Loader2 className="w-8 h-8 mx-auto animate-spin text-brand-line" />
            </div>
          ) : rows.length === 0 ? (
            <div className="py-24 text-center text-brand-muted border border-dashed border-brand-hair rounded-xl">
              Нет находок в этой категории
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-brand-hair">
              <table className="w-full text-sm">
                <thead className="bg-brand-bg text-left text-xs uppercase tracking-wider text-brand-muted">
                  <tr>
                    <th className="px-4 py-3">Код</th>
                    <th className="px-4 py-3">Название</th>
                    <th className="px-4 py-3">Регион</th>
                    <th className="px-4 py-3">Статус</th>
                    <th className="px-4 py-3">Цена</th>
                    <th className="px-4 py-3 text-right">Действия</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-brand-hair">
                  {rows.map((r) => (
                    <tr key={r.id}>
                      <td className="px-4 py-3 font-mono text-xs">
                        <Link
                          href={
                            /^AU-\d{4}$/.test(r.code)
                              ? `/${locale}/gold/${r.code}`
                              : `/${locale}/leads/${r.code}`
                          }
                          className="text-brand-accent hover:underline"
                        >
                          {r.code}
                        </Link>
                      </td>
                      <td className="px-4 py-3">{r.teaser_title || '—'}</td>
                      <td className="px-4 py-3 text-brand-muted">
                        {r.region || '—'}
                      </td>
                      <td className="px-4 py-3">
                        <span className="inline-flex px-2 py-0.5 rounded text-xs bg-brand-hair">
                          {r.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-brand-muted">
                        {r.price_display || '—'}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-2">
                          {busy === r.id ? (
                            <Loader2 className="w-4 h-4 animate-spin text-brand-muted" />
                          ) : (
                            <>
                              {r.status !== 'PUBLISHED' &&
                                r.tier !== 'GOLD_V1' && (
                                  <button
                                    onClick={() => setStatus(r.id, 'PUBLISHED')}
                                    className="inline-flex items-center gap-1 px-2 py-1 text-xs rounded bg-brand-ok text-brand-bg hover:opacity-90"
                                  >
                                    <Eye className="w-3 h-3" /> Опубликовать
                                  </button>
                                )}
                              {r.status === 'PUBLISHED' && (
                                <button
                                  onClick={() => setStatus(r.id, 'DRAFT')}
                                  className="inline-flex items-center gap-1 px-2 py-1 text-xs rounded border border-brand-hair hover:bg-brand-bg"
                                >
                                  <EyeOff className="w-3 h-3" /> Снять
                                </button>
                              )}
                              {r.status !== 'ARCHIVED' && (
                                <button
                                  onClick={() => setStatus(r.id, 'ARCHIVED')}
                                  className="inline-flex items-center gap-1 px-2 py-1 text-xs rounded border border-brand-hair hover:bg-brand-bg text-brand-muted"
                                >
                                  <Archive className="w-3 h-3" /> Архив
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>
    </>
  );
}
