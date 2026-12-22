'use client';

import { useRef, useState } from 'react';
import { safeTrack } from '@/lib/analytics/events';
import { readAttribution } from '@/lib/analytics/attribution';
import { CheckCircle2 } from 'lucide-react';
import { translate } from '@/lib/i18n/client';
import { getContactConfig, whatsappLink } from '@/lib/config/contacts';
import {
  INQUIRY_CHANNELS,
  INQUIRY_MESSAGE_MAX,
  INQUIRY_REQUESTS,
  INQUIRY_ROLES,
  type InquiryChannel,
  type InquiryRequest,
  type InquiryRole,
} from '@/lib/inquiries/schema';
import type { ServiceTopic } from '@/lib/services/topics';
import { getGuideSlug, guideSourcePath } from '@/lib/insights/contact-context';
import { toLocale } from '@/lib/seo/site';

interface InquiryFormProps {
  locale: string;
  leadCode?: string;
  serviceTopic?: ServiceTopic;
  initialMessage?: string;
  guideSlug?: string;
  /** One column whatever the screen (the object page's side column). */
  narrow?: boolean;
}

type State = 'idle' | 'sending' | 'done' | 'error' | 'rate' | 'invalid';

const CHANNEL_KEYS: Record<InquiryChannel, string> = {
  wechat: 'inquiry.channelWechat',
  whatsapp: 'inquiry.channelWhatsapp',
  email: 'inquiry.channelEmail',
  phone: 'inquiry.channelPhone',
  telegram: 'inquiry.channelTelegram',
};

// Keyboard and autofill only; labels and validation copy stay as approved.
const CONTACT_FIELD: Record<
  InquiryChannel,
  {
    type: 'tel' | 'email' | 'text';
    inputMode: 'tel' | 'email' | 'text';
    autoComplete: string;
  }
> = {
  whatsapp: { type: 'tel', inputMode: 'tel', autoComplete: 'tel' },
  phone: { type: 'tel', inputMode: 'tel', autoComplete: 'tel' },
  email: { type: 'email', inputMode: 'email', autoComplete: 'email' },
  telegram: { type: 'text', inputMode: 'text', autoComplete: 'on' },
  wechat: { type: 'text', inputMode: 'text', autoComplete: 'on' },
};

const input =
  'brand-focus w-full min-h-11 border border-brand-line bg-brand-surface px-3 py-2 text-sm text-brand-ink';
const label = 'mb-1 block text-xs font-medium text-brand-muted';

export default function InquiryForm({
  locale,
  leadCode,
  serviceTopic,
  initialMessage = '',
  guideSlug,
  narrow = false,
}: InquiryFormProps) {
  const t = (key: string) => translate(locale, key);
  const startedAt = useRef(Date.now());
  const [state, setState] = useState<State>('idle');
  const [channel, setChannel] = useState<InquiryChannel>(
    locale === 'zh' ? 'wechat' : 'whatsapp'
  );
  // What the visitor typed, kept for the messenger link when sending fails.
  const [unsent, setUnsent] = useState('');
  const { whatsappNumber } = getContactConfig();
  const [request, setRequest] = useState<InquiryRequest>('info');
  const [role, setRole] = useState<InquiryRole | ''>('');
  const guide = getGuideSlug(guideSlug);
  const pair = narrow
    ? 'grid grid-cols-1 gap-3'
    : 'grid grid-cols-1 sm:grid-cols-2 gap-3';

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setState('sending');
    setUnsent(
      [
        leadCode,
        leadCode && request === 'nda' ? 'NDA' : null,
        ...['name', 'company', 'country', 'contact', 'message'].map((field) =>
          String(form.get(field) ?? '').trim()
        ),
      ]
        .filter(Boolean)
        .join('\n')
    );
    try {
      const res = await fetch('/api/inquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: form.get('name'),
          company: form.get('company'),
          country: form.get('country'),
          channel,
          contact: form.get('contact'),
          message: form.get('message'),
          // Without an object there is nothing to sign an NDA on.
          request: leadCode ? request : 'info',
          role,
          consent: form.get('consent') === 'on',
          leadCode,
          locale,
          sourcePath: guide
            ? guideSourcePath(toLocale(locale), guide)
            : window.location.pathname,
          utm: readAttribution(
            window.location.pathname,
            window.location.search
          ),
          website: form.get('website') ?? '',
          elapsedMs: Date.now() - startedAt.current,
        }),
      });
      if (res.status === 429) return setState('rate');
      if (res.status === 400) return setState('invalid');
      const json = await res.json();
      if (!json.success) return setState('error');
      safeTrack('inquiry_submit', {
        lead: leadCode ?? '',
        channel,
        request: leadCode ? request : 'info',
        role,
        locale,
        topic: serviceTopic,
        guide,
      });
      setState('done');
    } catch {
      setState('error');
    }
  }

  if (state === 'done') {
    return (
      <div className="flex items-start gap-3 border border-brand-line bg-brand-surface p-4">
        <CheckCircle2 aria-hidden className="w-5 h-5 mt-0.5 text-brand-ink" />
        <div>
          <p className="text-sm font-semibold text-brand-ink">
            {t('inquiry.successTitle')}
          </p>
          <p className="text-sm text-brand-muted">{t('inquiry.successText')}</p>
        </div>
      </div>
    );
  }

  const errorText =
    state === 'rate'
      ? t('inquiry.rateLimited')
      : state === 'invalid'
        ? t('inquiry.invalid')
        : state === 'error'
          ? t('inquiry.error')
          : null;

  return (
    <form onSubmit={submit} className="space-y-3" data-inquiry-form="">
      {leadCode && (
        <fieldset>
          <legend className={label}>{t('inquiry.requestLabel')}</legend>
          <div className="grid grid-cols-2 border border-brand-line">
            {INQUIRY_REQUESTS.map((r) => (
              <label
                key={r}
                className={`flex min-h-11 cursor-pointer items-center justify-center px-2 text-center text-sm has-[:focus-visible]:outline has-[:focus-visible]:outline-2 ${
                  request === r
                    ? 'bg-brand-ink text-brand-bg'
                    : 'bg-brand-surface text-brand-ink'
                }`}
              >
                <input
                  type="radio"
                  name="request"
                  value={r}
                  checked={request === r}
                  onChange={() => setRequest(r)}
                  className="sr-only"
                />
                {t(`inquiry.request_${r}`)}
              </label>
            ))}
          </div>
          {request === 'nda' && (
            <p className="mt-1 text-xs text-brand-muted">
              {t('inquiry.ndaHint')}
            </p>
          )}
        </fieldset>
      )}
      <fieldset>
        <legend className={label}>{t('inquiry.roleLabel')}</legend>
        <div
          className={`grid gap-x-3 ${narrow ? 'grid-cols-1' : 'grid-cols-2'}`}
        >
          {INQUIRY_ROLES.map((r) => (
            <label
              key={r}
              className="flex min-h-11 cursor-pointer items-center gap-2 text-sm text-brand-ink"
            >
              <input
                type="radio"
                name="role"
                value={r}
                required
                checked={role === r}
                onChange={() => setRole(r)}
                className="size-[18px] shrink-0 accent-brand-ink"
              />
              {t(`inquiry.role_${r}`)}
            </label>
          ))}
        </div>
      </fieldset>
      <div>
        <label htmlFor="inq-name" className={label}>
          {t('inquiry.nameLabel')}
        </label>
        <input
          id="inq-name"
          name="name"
          required
          maxLength={120}
          className={input}
        />
      </div>
      <div className={pair}>
        <div>
          <label htmlFor="inq-company" className={label}>
            {t('inquiry.companyLabel')} {t('inquiry.optional')}
          </label>
          <input
            id="inq-company"
            name="company"
            maxLength={160}
            className={input}
          />
        </div>
        <div>
          <label htmlFor="inq-country" className={label}>
            {t('inquiry.countryLabel')} {t('inquiry.optional')}
          </label>
          <input
            id="inq-country"
            name="country"
            maxLength={80}
            className={input}
          />
        </div>
      </div>
      <div className={pair}>
        <div>
          <label htmlFor="inq-channel" className={label}>
            {t('inquiry.channelLabel')}
          </label>
          <select
            id="inq-channel"
            value={channel}
            onChange={(e) => setChannel(e.target.value as InquiryChannel)}
            className={input}
          >
            {INQUIRY_CHANNELS.map((c) => (
              <option key={c} value={c}>
                {t(CHANNEL_KEYS[c])}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="inq-contact" className={label}>
            {t('inquiry.contactLabel')} {t('inquiry.optional')}
          </label>
          <input
            id="inq-contact"
            name="contact"
            {...CONTACT_FIELD[channel]}
            minLength={3}
            maxLength={160}
            aria-describedby="inq-contact-hint"
            className={input}
          />
          {/* Mukhtar 25.11: the contact is optional — a soft hint instead of a block */}
          <p id="inq-contact-hint" className="mt-1 text-xs text-brand-muted">
            {t('inquiry.contactHint')}
          </p>
        </div>
      </div>
      <div>
        <label htmlFor="inq-message" className={label}>
          {t('inquiry.messageLabel')} {t('inquiry.optional')}
        </label>
        <textarea
          id="inq-message"
          name="message"
          defaultValue={initialMessage}
          rows={3}
          maxLength={INQUIRY_MESSAGE_MAX}
          placeholder={t('inquiry.messagePlaceholder')}
          className={`${input} resize-y`}
        />
      </div>
      {/* Honeypot — hidden from people and assistive tech */}
      <div
        aria-hidden="true"
        className="absolute -left-[9999px] w-px h-px overflow-hidden"
      >
        <label htmlFor="inq-website">Website</label>
        <input
          id="inq-website"
          name="website"
          tabIndex={-1}
          autoComplete="off"
        />
      </div>
      <label className="flex cursor-pointer items-start gap-2 text-xs text-brand-muted">
        <input
          type="checkbox"
          name="consent"
          required
          className="mt-0.5 size-[18px] shrink-0 accent-brand-ink"
        />
        <span>
          {t('inquiry.consentBefore')}
          <a
            href={`/${locale}/legal/privacy`}
            target="_blank"
            rel="noopener"
            className="brand-focus underline underline-offset-2"
          >
            {t('inquiry.consentLink')}
          </a>
        </span>
      </label>
      {errorText && (
        <p role="alert" className="text-sm text-brand-bad">
          {errorText}
        </p>
      )}
      {state === 'error' && whatsappNumber && (
        <a
          href={whatsappLink(whatsappNumber, unsent)}
          target="_blank"
          rel="noopener noreferrer"
          className="brand-focus inline-flex min-h-11 items-center text-sm font-medium text-brand-ink underline"
        >
          {t('inquiry.sendByWhatsapp')}
        </a>
      )}
      <button
        type="submit"
        disabled={state === 'sending'}
        className="brand-button brand-focus w-full disabled:opacity-60"
      >
        {state === 'sending' ? t('inquiry.sending') : t('inquiry.submit')}
      </button>
    </form>
  );
}
