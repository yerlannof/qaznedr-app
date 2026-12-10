'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { CheckCircle2, Clock, FileText } from 'lucide-react';

// Mirrors the established ShowInterestButton pattern: login redirect if no session,
// plain POST otherwise. Captures interest into lead_unlock_requests.
export default function LeadUnlockForm({
  code,
  locale,
}: {
  code: string;
  locale: string;
}) {
  const router = useRouter();
  const { data: session } = useSession();
  const [message, setMessage] = useState('');
  const [phone, setPhone] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'done' | 'error'>(
    'idle'
  );

  const fullUrl = `/${locale}/leads/${code}/full`;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!session?.user) {
      router.push(
        `/${locale}/auth/login?callbackUrl=${encodeURIComponent(fullUrl)}`
      );
      return;
    }
    setState('sending');
    try {
      const res = await fetch(`/api/leads/${code}/request`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message, contact_phone: phone }),
      });
      if (res.status === 401) {
        router.push(
          `/${locale}/auth/login?callbackUrl=${encodeURIComponent(fullUrl)}`
        );
        return;
      }
      setState(res.ok ? 'done' : 'error');
    } catch {
      setState('error');
    }
  }

  if (state === 'done') {
    return (
      <div
        role="status"
        aria-live="polite"
        className="border border-brand-line bg-brand-surface p-5"
      >
        <div className="flex flex-col items-center text-center">
          <CheckCircle2 aria-hidden className="h-8 w-8 text-brand-ok" />
          <p className="mt-2 text-sm font-semibold text-brand-ink">
            Заявка отправлена
          </p>
        </div>
        <ol className="mt-4 space-y-2.5 text-sm text-brand-muted">
          <li className="flex items-start gap-2">
            <Clock
              aria-hidden
              className="mt-0.5 h-4 w-4 shrink-0 text-brand-ink"
            />
            <span>
              Свяжемся в течение 24 часов и пришлём реквизиты для оплаты.
            </span>
          </li>
          <li className="flex items-start gap-2">
            <FileText
              aria-hidden
              className="mt-0.5 h-4 w-4 shrink-0 text-brand-ink"
            />
            <span>
              После оплаты передадим полный пакет: координаты, архивные данные
              опробования, юридический статус и контакты.
            </span>
          </li>
        </ol>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <textarea
        id="lead-unlock-message"
        aria-label="Коротко: ваш интерес или вопрос (необязательно)"
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        placeholder="Коротко: ваш интерес / вопрос (необязательно)"
        rows={3}
        className="brand-focus w-full min-h-11 border border-brand-line bg-brand-surface px-3 py-2 text-sm text-brand-ink placeholder:text-brand-muted"
      />
      <input
        id="lead-unlock-phone"
        type="tel"
        aria-label="Телефон для связи"
        value={phone}
        onChange={(e) => setPhone(e.target.value)}
        placeholder="Телефон для связи"
        className="brand-focus w-full min-h-11 border border-brand-line bg-brand-surface px-3 py-2 text-sm text-brand-ink placeholder:text-brand-muted"
      />
      <button
        type="submit"
        disabled={state === 'sending'}
        aria-busy={state === 'sending'}
        className="brand-button brand-focus w-full disabled:opacity-60"
      >
        {state === 'sending'
          ? 'Отправка…'
          : session?.user
            ? 'Запросить доступ'
            : 'Войти и запросить доступ'}
      </button>
      {state === 'error' && (
        <p
          role="alert"
          className="text-center text-sm font-medium text-brand-bad"
        >
          Не удалось отправить. Попробуйте ещё раз.
        </p>
      )}
    </form>
  );
}
