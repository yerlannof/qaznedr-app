'use client';

import Image from 'next/image';
import { useState, type ReactNode } from 'react';
import { safeTrack } from '@/lib/analytics/events';
import { Check, Copy, Mail, MessageCircle } from 'lucide-react';
import type { ServiceTopic } from '@/lib/services/topics';
import { translate } from '@/lib/i18n/client';
import {
  prepareContactMessage,
  whatsappLink,
  type ContactConfig,
} from '@/lib/config/contacts';
import { getGuideSlug, guideTitle } from '@/lib/insights/contact-context';
import { toLocale } from '@/lib/seo/site';

interface ContactChannelsProps {
  config: ContactConfig;
  locale: string;
  leadCode?: string;
  serviceTopic?: ServiceTopic;
  guideSlug?: string;
  /** Ready message from an approved card (e.g. an asset offer). */
  message?: string;
}

const card = 'border border-brand-line bg-brand-surface p-5';

/**
 * A card code never splits at its hyphen («QN-» / «201», ZH card 11.12).
 * Only the rendering changes: the copied text stays as it is.
 */
function keepCodes(text: string): ReactNode {
  return text.split(/(QN-[A-Z0-9]+)/).map((part, i) =>
    i % 2 ? (
      <span key={i} className="whitespace-nowrap">
        {part}
      </span>
    ) : (
      part
    )
  );
}

export default function ContactChannels({
  config,
  locale,
  leadCode,
  serviceTopic,
  guideSlug,
  message: presetMessage,
}: ContactChannelsProps) {
  const t = (key: string, params?: Record<string, unknown>) =>
    translate(locale, key, params);
  const guide = getGuideSlug(guideSlug);
  const subject =
    (guide ? guideTitle(toLocale(locale), guide) : undefined) ??
    (serviceTopic ? t(`holdingServices.${serviceTopic}.title`) : '');
  const context = [leadCode, subject].filter(Boolean).join(' · ');
  const message = prepareContactMessage(
    presetMessage ??
      [
        leadCode
          ? t('contact.whatsappTextLead', { code: leadCode })
          : t('contact.whatsappTextGeneral'),
        subject,
      ]
        .filter(Boolean)
        .join('\n')
  );
  const [copied, setCopied] = useState(false);
  const [messageCopied, setMessageCopied] = useState(false);

  const copyWeChat = async () => {
    if (!config.wechatId) return;
    try {
      if (!navigator.clipboard) return;
      await navigator.clipboard.writeText(config.wechatId);
      setCopied(true);
      safeTrack('wechat_copy', {
        locale,
        lead: leadCode ?? '',
        topic: serviceTopic,
        guide,
      });
    } catch {
      // Clipboard blocked (e.g. WeChat in-app browser): ID stays selectable.
    }
  };

  const copyMessage = async () => {
    try {
      if (!navigator.clipboard) return;
      await navigator.clipboard.writeText(message);
      setMessageCopied(true);
      safeTrack('contact_context_copy', {
        locale,
        lead: leadCode ?? '',
        topic: serviceTopic,
        guide,
      });
    } catch {
      // The message remains visible and selectable when clipboard access fails.
    }
  };

  const wechat =
    config.wechatId || config.wechatQrSrc ? (
      <section key="wechat" data-channel="wechat" className={card}>
        <h3 className="flex items-center gap-2 text-sm font-semibold text-brand-ink">
          <MessageCircle aria-hidden className="w-4 h-4 text-brand-muted" />
          {t('contact.wechatTitle')}
        </h3>
        <p
          className={`mt-1 text-xs text-brand-muted${leadCode && config.wechatId ? ' hidden md:block' : ''}`}
        >
          {leadCode
            ? keepCodes(t('contact.wechatHint', { code: leadCode }))
            : t('contact.wechatServiceHint')}
        </p>
        {leadCode && config.wechatId && (
          // A QR code cannot be scanned by the phone that shows it: there the
          // visitor copies the ID and opens WeChat in one tap.
          <p
            data-wechat="phone-hint"
            className="mt-1 text-xs text-brand-muted md:hidden"
          >
            {keepCodes(t('contact.wechatPhoneHint', { code: leadCode }))}
          </p>
        )}
        {config.wechatQrSrc && (
          <Image
            src={config.wechatQrSrc}
            alt={t('contact.wechatQrAlt')}
            width={176}
            height={176}
            className={`mt-3 border border-brand-line bg-brand-surface${leadCode && config.wechatId ? ' hidden md:block' : ''}`}
          />
        )}
        {leadCode && config.wechatId && (
          <a
            href="weixin://"
            data-wechat="open"
            onClick={() => {
              void copyWeChat();
            }}
            className="brand-button brand-focus mt-3 inline-flex min-h-11 items-center gap-2 px-4 text-sm md:hidden"
          >
            <MessageCircle aria-hidden className="size-4" />
            {t('contact.wechatOpen')}
          </a>
        )}
        {config.wechatId && (
          <div className="mt-3 flex items-center gap-2">
            <span className="select-all font-mono text-sm text-brand-ink">
              {config.wechatId}
            </span>
            <button
              type="button"
              onClick={copyWeChat}
              className="brand-focus inline-flex min-h-11 items-center gap-1 border border-brand-line px-3 text-xs text-brand-ink hover:bg-brand-bg transition-colors"
            >
              {copied ? (
                <Check aria-hidden className="w-3.5 h-3.5" />
              ) : (
                <Copy aria-hidden className="w-3.5 h-3.5" />
              )}
              {copied ? t('contact.copied') : t('contact.copy')}
            </button>
          </div>
        )}
        {message && (
          <div className="mt-4 border-t border-brand-line pt-4">
            <span className="whitespace-pre-line break-words select-all text-sm text-brand-ink">
              {keepCodes(message)}
            </span>
            <button
              type="button"
              onClick={copyMessage}
              aria-label={`${messageCopied ? t('contact.copied') : t('contact.copy')} ${message.replace(/\s+/g, ' ')}`}
              className="brand-focus ml-3 inline-flex min-h-11 items-center gap-1 border border-brand-line px-3 text-xs text-brand-ink hover:bg-brand-bg transition-colors"
            >
              {messageCopied ? (
                <Check aria-hidden className="size-4" />
              ) : (
                <Copy aria-hidden className="size-4" />
              )}
              {messageCopied ? t('contact.copied') : t('contact.copy')}
            </button>
          </div>
        )}
      </section>
    ) : null;

  const whatsapp = config.whatsappNumber ? (
    <section key="whatsapp" data-channel="whatsapp" className={card}>
      <h3 className="text-sm font-semibold text-brand-ink">
        {t('contact.whatsappTitle')}
      </h3>
      <a
        href={whatsappLink(config.whatsappNumber, message)}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() =>
          safeTrack('click_whatsapp', {
            locale,
            lead: leadCode ?? '',
            topic: serviceTopic,
            guide,
          })
        }
        className="brand-button brand-focus mt-3 w-full"
      >
        <MessageCircle aria-hidden className="w-4 h-4" />
        {t('contact.whatsappCta')}
      </a>
    </section>
  ) : null;

  const email = config.email ? (
    <section key="email" data-channel="email" className={card}>
      <h3 className="text-sm font-semibold text-brand-ink">
        {t('contact.emailTitle')}
      </h3>
      <a
        href={`mailto:${config.email}${context ? `?body=${encodeURIComponent(message)}` : ''}`}
        onClick={() =>
          safeTrack('click_email', {
            locale,
            lead: leadCode ?? '',
            topic: serviceTopic,
            guide,
          })
        }
        className="brand-focus mt-2 inline-flex min-h-11 items-center gap-2 text-sm text-brand-ink underline underline-offset-4 decoration-brand-line hover:text-brand-muted"
      >
        <Mail aria-hidden className="w-4 h-4" />
        {config.email}
      </a>
    </section>
  ) : null;

  const ordered =
    locale === 'zh' ? [wechat, whatsapp, email] : [whatsapp, wechat, email];
  const visible = ordered.filter(Boolean);
  if (!visible.length) return null;

  return <div className="space-y-3">{visible}</div>;
}
